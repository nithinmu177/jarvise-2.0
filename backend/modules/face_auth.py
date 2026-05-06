"""
face_recognition_module.py — Jarvies Face Recognition Security
Uses OpenCV + DeepFace to verify the authorized user via webcam.
Enrolls owner face on first run, then authenticates on each session start.
"""

import os
import time
import threading
from pathlib import Path
from typing import Optional, Tuple
from utils.logger import log


class FaceAuth:
    """
    Face authentication using DeepFace (built on top of OpenCV).
    - Enroll: captures owner face photos from webcam
    - Verify: compares live webcam frame to enrolled face
    """

    ENROLL_SAMPLES = 5          # Number of face captures during enrollment
    VERIFY_THRESHOLD = 0.6      # Cosine similarity threshold
    MODEL = "VGG-Face"          # DeepFace model: VGG-Face | Facenet | ArcFace

    def __init__(self, face_data_path: Path):
        self.face_data_path = face_data_path
        self.face_data_path.mkdir(parents=True, exist_ok=True)
        self._authorized = False
        self._cv2 = None
        self._deepface = None
        self._load_libs()

    def _load_libs(self):
        """Lazy-load heavy libraries."""
        try:
            import cv2
            self._cv2 = cv2
        except ImportError:
            log.warning("[FaceAuth] opencv-python not installed.")
        try:
            from deepface import DeepFace
            self._deepface = DeepFace
        except ImportError:
            log.warning("[FaceAuth] deepface not installed.")

    @property
    def is_enrolled(self) -> bool:
        """Check if owner face is enrolled."""
        imgs = list(self.face_data_path.glob("owner_*.jpg"))
        return len(imgs) >= self.ENROLL_SAMPLES

    def enroll(self, owner_name: str = "owner") -> bool:
        """
        Capture webcam frames and save as enrollment images.
        Returns True if enrollment succeeded.
        """
        if not self._cv2:
            log.error("[FaceAuth] OpenCV not available for enrollment.")
            return False

        cv2 = self._cv2
        cap = cv2.VideoCapture(0)
        if not cap.isOpened():
            log.error("[FaceAuth] Cannot open webcam.")
            return False

        log.info(f"[FaceAuth] Starting enrollment for {owner_name}. Look at the camera...")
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
                face_img = frame[y:y+h, x:x+w]
                path = self.face_data_path / f"{owner_name}_{count}.jpg"
                cv2.imwrite(str(path), face_img)
                count += 1
                log.info(f"[FaceAuth] Captured sample {count}/{self.ENROLL_SAMPLES}")
                time.sleep(0.5)
                break

        cap.release()
        log.success(f"[FaceAuth] Enrollment complete: {count} samples saved.")
        return count >= self.ENROLL_SAMPLES

    def verify(self, timeout: int = 10) -> Tuple[bool, str]:
        """
        Capture a webcam frame and verify against enrolled face.
        Returns (authorized: bool, message: str).
        """
        if not self.is_enrolled:
            log.warning("[FaceAuth] No enrolled face. Bypassing authentication.")
            return True, "No enrollment — access granted (enroll first)."

        if not self._cv2 or not self._deepface:
            log.warning("[FaceAuth] Libraries unavailable — bypassing auth.")
            return True, "Face auth libraries unavailable — access granted."

        cv2 = self._cv2
        DeepFace = self._deepface

        cap = cv2.VideoCapture(0)
        if not cap.isOpened():
            return True, "Webcam unavailable — access granted."

        log.info("[FaceAuth] Verifying identity...")
        start = time.time()
        captured_path = self.face_data_path / "_verify_frame.jpg"

        while time.time() - start < timeout:
            ret, frame = cap.read()
            if ret:
                cv2.imwrite(str(captured_path), frame)
                break
        cap.release()

        if not captured_path.exists():
            return False, "Could not capture frame for verification."

        # Get all enrolled images
        enrolled = list(self.face_data_path.glob("owner_*.jpg"))
        if not enrolled:
            return True, "No enrollment found — access granted."

        try:
            for enrolled_img in enrolled:
                result = DeepFace.verify(
                    img1_path=str(captured_path),
                    img2_path=str(enrolled_img),
                    model_name=self.MODEL,
                    enforce_detection=False,
                )
                if result.get("verified"):
                    log.success("[FaceAuth] Identity verified ✓")
                    self._authorized = True
                    return True, "Identity verified. Welcome back."

            log.warning("[FaceAuth] Face not recognized.")
            return False, "Face not recognized. Access denied."

        except Exception as e:
            log.error(f"[FaceAuth] Verification error: {e}")
            return True, f"Verification error — access granted: {e}"
        finally:
            if captured_path.exists():
                captured_path.unlink()

    def analyze_emotion(self) -> str:
        """
        Capture a frame and analyze the user's current emotion.
        Returns the dominant emotion (e.g., 'happy', 'neutral', 'angry').
        """
        if not self._cv2 or not self._deepface:
            return "neutral"

        cv2 = self._cv2
        DeepFace = self._deepface

        cap = cv2.VideoCapture(0)
        if not cap.isOpened():
            return "neutral"

        ret, frame = cap.read()
        cap.release()

        if not ret:
            return "neutral"

        try:
            # DeepFace.analyze returns a list of dictionaries (one per face)
            results = DeepFace.analyze(
                img_path=frame,
                actions=['emotion'],
                enforce_detection=False,
                silent=True
            )
            if results:
                emotion = results[0]['dominant_emotion']
                log.info(f"[FaceAuth] Detected emotion: {emotion}")
                return emotion
        except Exception as e:
            log.error(f"[FaceAuth] Emotion analysis error: {e}")

        return "neutral"


# Singleton
_face_auth: Optional[FaceAuth] = None

def get_face_auth() -> FaceAuth:
    global _face_auth
    if _face_auth is None:
        from config import settings
        _face_auth = FaceAuth(face_data_path=settings.FACE_DATA_PATH)
    return _face_auth
