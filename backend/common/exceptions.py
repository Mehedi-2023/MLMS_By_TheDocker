from rest_framework.exceptions import APIException


class BusinessRuleError(APIException):
    status_code = 400
    default_detail = "This action is not allowed."
    default_code = "business_rule"


class ConflictError(APIException):
    status_code = 409
    default_detail = "This record has already been processed."
    default_code = "conflict"


class InsufficientBranchCashException(APIException):
    status_code = 400
    default_detail = "Insufficient branch cash drawer balance."
    default_code = "insufficient_branch_cash"


def _first_message(detail) -> str:
    if isinstance(detail, dict):
        key, value = next(iter(detail.items()), ("", "Invalid request."))
        message = _first_message(value)
        return message if key in ("non_field_errors", "detail", "") else f"{key}: {message}"
    if isinstance(detail, list):
        return next((_first_message(item) for item in detail if item), "Invalid request.")
    return str(detail)


def api_exception_handler(exc, context):
    """Every error has the shape {"error": str, "code": str, "fields"?: {...}}."""
    # Imported here: DRF loads this module while rest_framework.views is still initialising.
    from rest_framework.views import exception_handler

    response = exception_handler(exc, context)
    if response is None:
        return None
    data = response.data
    payload = {"error": _first_message(data), "code": getattr(exc, "default_code", "error")}
    detail = getattr(exc, "detail", None)
    if hasattr(detail, "code"):
        payload["code"] = detail.code
    elif isinstance(data, dict):
        payload["fields"] = data
    response.data = payload
    return response
