import io
import logging
import threading
from typing import List, Optional

import numpy as np
from PIL import Image

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class ClipEmbeddingService:
    """Thread-safe lazy loader for 512-d sentence-transformers/clip-ViT-B-32 embeddings."""

    def __init__(self) -> None:
        self._model = None
        self._lock = threading.Lock()
        self._load_error: Optional[str] = None

    @property
    def is_loaded(self) -> bool:
        return self._model is not None

    @property
    def load_error(self) -> Optional[str]:
        return self._load_error

    def _get_model(self):
        if self._model is not None:
            return self._model
        with self._lock:
            if self._model is not None:
                return self._model
            settings = get_settings()
            try:
                from sentence_transformers import SentenceTransformer

                logger.info("Loading CLIP model: %s", settings.clip_model_name)
                self._model = SentenceTransformer(settings.clip_model_name)
                self._load_error = None
                return self._model
            except Exception as exc:
                self._load_error = str(exc)
                logger.exception("Failed to load CLIP model %s", settings.clip_model_name)
                raise RuntimeError(f"Unable to load CLIP model: {exc}") from exc

    @staticmethod
    def _l2_normalize(vec: np.ndarray) -> np.ndarray:
        norm = float(np.linalg.norm(vec))
        if norm == 0.0:
            return vec
        return vec / norm

    def embed_item(
        self,
        image_bytes: Optional[bytes] = None,
        text_summary: Optional[str] = None,
    ) -> tuple[List[float], str]:
        """
        Compute a normalized 512-dimensional CLIP embedding.

        When both image and text are provided, fuses image (0.80) and text (0.20)
        embeddings in CLIP's shared 512-d latent space and L2-normalizes the result.
        When only text is provided (e.g., lost report without photo), encodes text
        directly for cross-modal retrieval against found-item photos.
        """
        model = self._get_model()

        img_vec: Optional[np.ndarray] = None
        txt_vec: Optional[np.ndarray] = None

        if image_bytes:
            with Image.open(io.BytesIO(image_bytes)) as img:
                rgb = img.convert("RGB")
                encoded = model.encode(rgb, normalize_embeddings=True)
                img_vec = np.asarray(encoded, dtype=np.float32)

        if text_summary and text_summary.strip():
            # CLIP text encoder has a 77-token limit; keep summary concise and salient
            concise_text = text_summary.strip()[:300]
            encoded_txt = model.encode(concise_text, normalize_embeddings=True)
            txt_vec = np.asarray(encoded_txt, dtype=np.float32)

        if img_vec is not None and txt_vec is not None:
            fused = self._l2_normalize(0.80 * img_vec + 0.20 * txt_vec)
            mode = "clip_image_text_fused"
        elif img_vec is not None:
            fused = self._l2_normalize(img_vec)
            mode = "clip_image_only"
        elif txt_vec is not None:
            fused = self._l2_normalize(txt_vec)
            mode = "clip_text_crossmodal"
        else:
            raise ValueError("Either image_bytes or text_summary is required to compute CLIP embedding.")

        if fused.shape[0] != 512:
            raise RuntimeError(f"Expected 512-d CLIP vector, got {fused.shape[0]}-d.")

        return fused.tolist(), mode


clip_service = ClipEmbeddingService()
