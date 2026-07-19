"""Make Bedrock throttling visible.

Our wrapper caught every boto error, wrapped it as a retryable
BedrockError, and let tenacity retry. Correct — but a throttling storm
looked like any other blip. Classify capacity errors by their botocore
error code and log them distinctly so a metric filter can alarm on the
burst.

Match the error CODE, not a substring of the message — Bedrock surfaces
capacity problems under several codes.
"""

from __future__ import annotations

import structlog

logger = structlog.get_logger(__name__)

_THROTTLE_CODES = {
    "ThrottlingException",
    "TooManyRequestsException",
    "ServiceQuotaExceededException",
    "ModelTimeoutException",
    "ServiceUnavailableException",
}


def _is_throttle(exc: Exception) -> bool:
    if not hasattr(exc, "response"):
        return False
    code = getattr(exc, "response", {}).get("Error", {}).get("Code", "")
    return code in _THROTTLE_CODES


def _note_bedrock_error(exc: Exception, model_id: str) -> None:
    """Log a distinct ``bedrock_throttled`` event for capacity errors.
    Non-throttle errors stay generic (the caller still raises/retries)."""
    if _is_throttle(exc):
        logger.warning("bedrock_throttled", model=model_id)


# Usage in the Bedrock wrapper's except block:
#
#   try:
#       response = self.client.invoke_model(...)
#   except Exception as exc:                 # wrap every boto error
#       _note_bedrock_error(exc, model_id)   # <- one line added
#       raise BedrockError(str(exc)) from exc
