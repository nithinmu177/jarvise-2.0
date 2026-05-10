"""
face_auth.py - Jarvies face recognition security.

The preferred verifier is DeepFace when installed. On this machine-friendly
path, Jarvies also has an OpenCV-only fallback so the owner lock can still run
without TensorFlow/DeepFace.
"""

import json
import shutil
import time
from pathlib import Path
from typing import Optional, Tuple

from utils.logger import log


class FaceAuth:
    ENROLL_SAMPLES = 5
    MODEL = "VGG-Face"

    def __init__(self, face_data_path: Path):
        self.face_data_path = face_data_path
        self.face_data_path.mkdir(parents=True, exist_ok=True)
        self._authorized = False
        self._last_emotion = "neutral"
        self._trusted_user = "Nitin"
        self._cv2 = None
        self._deepface = None
        self._load_metadata()
        self._load_libs()

    @property
    def _metadata_path(self) -> Path:
        return self.face_data_path / "owner.json"

    def _load_metadata(self):
        try:
            if self._metadata_path.exists():
                data = json.loads(self._metadata_path.read_text(encoding="utf-8"))
                self._trusted_user = str(data.get("trusted_user") or "Nitin")
        except Exception as e:
            log.warning(f"[FaceAuth] Could not load face metadata: {e}")

    def _save_metadata(self):
        data = {
            "trusted_user": self._trusted_user,
            "updated_at": int(time.time()),
        }
        self._metadata_path.write_text(json.dumps(data, indent=2), encoding="utf-8")

    def _load_libs(self):
        try:
            import cv2
            self._cv2 = cv2
        except ImportError:
            log.warning("[FaceAuth] opencv-python not installed.")

        try:
            from deepface import DeepFace
            self._deepface = DeepFace
        except ImportError:
            log.warning("[FaceAuth] deepface not installed; using OpenCV fallback.")

    @property
    def is_enrolled(self) -> bool:
        return len(list(self.face_data_path.glob("owner_*.jpg"))) >= 1

    @property
    def owner_image_path(self) -> Optional[Path]:
        imgs = sorted(self.face_data_path.glob("owner_*.jpg"))
        return imgs[0] if imgs else None

    @property
    def trusted_user(self) -> str:
        return self._trusted_user

    def enroll_from_upload(
        self,
        source_path: Path,
        owner_name: str = "owner",
        trusted_user: str = "Nitin",
        authorize: bool = True,
    ) -> bool:
        self.face_data_path.mkdir(parents=True, exist_ok=True)
        for old_img in self.face_data_path.glob(f"{owner_name}_*.jpg"):
            old_img.unlink(missing_ok=True)

        target = self.face_data_path / f"{owner_name}_0.jpg"
        shutil.copyfile(source_path, target)
        self._trusted_user = trusted_user.strip()[:50] or "Nitin"
        self._authorized = bool(authorize)
        self._save_metadata()
        log.success(f"[FaceAuth] Trusted face handed over to {self._trusted_user}: {target}")
        return target.exists()

    def enroll(self, owner_name: str = "owner") -> bool:
        if not self._cv2:
            log.error("[FaceAuth] OpenCV not available for enrollment.")
            return False

        cv2 = self._cv2
        cap = cv2.VideoCapture(0)
        if not cap.isOpened():
            log.error("[FaceAuth] Cannot open webcam.")
            return False

        face_cascade = cv2.CascadeClassifier(
            cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
        )
        count = 0
        while count < self.ENROLL_SAMPLES:
            ret, frame = cap.read()
            if not ret:
                continue

            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            faces = face_cascade.detectMultiScale(gray, 1.3, 5)

            for (x, y, w, h) in faces:
                face_img = frame[y:y + h, x:x + w]
                path = self.face_data_path / f"{owner_name}_{count}.jpg"
                cv2.imwrite(str(path), face_img)
                count += 1
                time.sleep(0.5)
                break

        cap.release()
        return count >= self.ENROLL_SAMPLES

    def _extract_face(self, image):
        if not self._cv2 or image is None:
            return image

        cv2 = self._cv2
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        face_cascade = cv2.CascadeClassifier(
            cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
        )
        faces = face_cascade.detectMultiScale(gray, 1.2, 5)
        if len(faces) == 0:
            return image

        x, y, w, h = max(faces, key=lambda box: box[2] * box[3])
        pad = int(max(w, h) * 0.18)
        y1, y2 = max(0, y - pad), min(image.shape[0], y + h + pad)
        x1, x2 = max(0, x - pad), min(image.shape[1], x + w + pad)
        return image[y1:y2, x1:x2]

    def _opencv_verify(self, captured_path: Path, enrolled_paths) -> Tuple[bool, str]:
        if not self._cv2:
            return False, "OpenCV unavailable. Access denied."

        cv2 = self._cv2
        live = cv2.imread(str(captured_path))
        if live is None:
            return False, "Could not read webcam frame."

        live_face = self._extract_face(live)
        live_gray = cv2.cvtColor(live_face, cv2.COLOR_BGR2GRAY)
        live_gray = cv2.equalizeHist(cv2.resize(live_gray, (160, 160)))
        live_hist = cv2.calcHist([live_gray], [0], None, [64], [0, 256])
        cv2.normalize(live_hist, live_hist)

        best_score = 0.0
        for enrolled_img in enrolled_paths:
            owner = cv2.imread(str(enrolled_img))
            if owner is None:
                continue

            owner_face = self._extract_face(owner)
            owner_gray = cv2.cvtColor(owner_face, cv2.COLOR_BGR2GRAY)
            owner_gray = cv2.equalizeHist(cv2.resize(owner_gray, (160, 160)))
            owner_hist = cv2.calcHist([owner_gray], [0], None, [64], [0, 256])
            cv2.normalize(owner_hist, owner_hist)

            hist_score = max(0.0, cv2.compareHist(live_hist, owner_hist, cv2.HISTCMP_CORREL))
            template_score = max(0.0, float(cv2.matchTemplate(live_gray, owner_gray, cv2.TM_CCOEFF_NORMED)[0][0]))
            best_score = max(best_score, (hist_score * 0.45) + (template_score * 0.55))

        if best_score >= 0.42:
            self._authorized = True
            return True, f"Identity verified. Match {best_score * 100:.1f}%."

        self._authorized = False
        return False, f"Face not recognized. Best match {best_score * 100:.1f}%."

    def verify(self, timeout: int = 3) -> Tuple[bool, str]:
        if not self.is_enrolled:
            self._authorized = False
            return False, "No owner face enrolled. Add Nitin's face first."

        if self._authorized:
            return True, f"Trusted face already active for {self._trusted_user}."

        if not self._cv2:
            self._authorized = False
            return False, "Camera recognition is unavailable. Use the face handover password to grant access."

        cv2 = self._cv2
        cap = cv2.VideoCapture(0)
        if not cap.isOpened():
            self._authorized = False
            return False, "Webcam unavailable. Access denied."
        cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
        cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)

        captured_path = self.face_data_path / "_verify_frame.jpg"
        start = time.time()
        while time.time() - start < timeout:
            ret, frame = cap.read()
            if ret:
                cv2.imwrite(str(captured_path), frame)
                break
        cap.release()

        if not captured_path.exists():
            self._authorized = False
            return False, "Could not capture frame for verification."

        enrolled = list(self.face_data_path.glob("owner_*.jpg"))
        if not enrolled:
            self._authorized = False
            return False, "No enrollment found. Access denied."

        try:
            if not self._deepface:
                return self._opencv_verify(captured_path, enrolled)

            for enrolled_img in enrolled:
                result = self._deepface.verify(
                    img1_path=str(captured_path),
                    img2_path=str(enrolled_img),
                    model_name=self.MODEL,
                    enforce_detection=False,
                )
                if result.get("verified"):
                    self._authorized = True
                    return True, "Identity verified. Welcome back."

            self._authorized = False
            return False, "Face not recognized. Access denied."
        except Exception as e:
            self._authorized = False
            log.error(f"[FaceAuth] Verification error: {e}")
            return False, f"Verification error. Access denied: {e}"
        finally:
            captured_path.unlink(missing_ok=True)

    def analyze_emotion(self) -> str:
        if not self._cv2 or not self._deepface:
            return "neutral"

        cv2 = self._cv2
        cap = cv2.VideoCapture(0)
        if not cap.isOpened():
            return "neutral"

        ret, frame = cap.read()
        cap.release()
        if not ret:
            return "neutral"

        try:
            results = self._deepface.analyze(
                img_path=frame,
                actions=["emotion"],
                enforce_detection=False,
                silent=True,
            )
            if results:
                return results[0]["dominant_emotion"]
        except Exception as e:
            log.error(f"[FaceAuth] Emotion analysis error: {e}")

        return "neutral"


_face_auth: Optional[FaceAuth] = None


def get_face_auth() -> FaceAuth:
    global _face_auth
    if _face_auth is None:
        from config import settings
        _face_auth = FaceAuth(face_data_path=settings.FACE_DATA_PATH)
    return _face_auth
