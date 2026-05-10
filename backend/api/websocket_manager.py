"""
websocket_manager.py — Manages all WebSocket connections for live UI updates.
"""

import json
from typing import Dict, Set
from fastapi import WebSocket
from utils.logger import log


class WebSocketManager:
    """Manages connected WebSocket clients and broadcasts messages."""

    def __init__(self):
        self.active: Set[WebSocket] = set()

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active.add(ws)
        log.info(f"[WS] Client connected. Total: {len(self.active)}")

    def disconnect(self, ws: WebSocket):
        self.active.discard(ws)
        log.info(f"[WS] Client disconnected. Total: {len(self.active)}")

    async def broadcast(self, data: dict):
        """Send a JSON message to all connected clients."""
        if not self.active:
            return
        message = json.dumps(data)
        dead = set()
        for ws in self.active:
            try:
                # Only send if the connection is still open
                if ws.client_state.value == 1:  # 1 is OPEN
                    await ws.send_text(message)
                else:
                    dead.add(ws)
            except Exception:
                dead.add(ws)
        self.active -= dead

    async def send_to(self, ws: WebSocket, data: dict):
        """Send a JSON message to a specific client."""
        try:
            if ws.client_state.value == 1:
                await ws.send_text(json.dumps(data))
            else:
                self.active.discard(ws)
        except Exception as e:
            log.warning(f"[WS] Send error: {e}")
            self.active.discard(ws)


# Singleton
manager = WebSocketManager()
