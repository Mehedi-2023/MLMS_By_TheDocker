from rest_framework.exceptions import APIException


class InsufficientBranchCashException(APIException):
    status_code = 400
    default_detail = "Insufficient branch cash drawer balance for disbursement."
    default_code = "insufficient_branch_cash"
