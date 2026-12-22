from rest_framework.permissions import BasePermission

ADMIN = "Administrator"
LOAN_OFFICER = "Loan Officer"
APPROVER = "Approving Officer"
FIELD_OFFICER = "Field Officer"
CASHIER = "Cashier / Collection Staff"
BORROWER = "Borrower / Client"

STAFF_ROLES = (ADMIN, LOAN_OFFICER, APPROVER, FIELD_OFFICER, CASHIER)


class IsSignedIn(BasePermission):
    """Any active account, borrowers included. Only for account endpoints."""

    def has_permission(self, request, view) -> bool:
        return bool(request.user and request.user.is_authenticated)


class IsStaffMember(IsSignedIn):
    """Project-wide default: signed-in staff. Borrowers are refused."""

    def has_permission(self, request, view) -> bool:
        return super().has_permission(request, view) and request.user.role in STAFF_ROLES


class IsBorrower(IsSignedIn):
    def has_permission(self, request, view) -> bool:
        return super().has_permission(request, view) and request.user.role == BORROWER


class HasRolePermission(IsStaffMember):
    """
    Checks `allowed_roles` on the view: a tuple for every action, or a dict of
    action (lower-case HTTP method for plain APIViews) -> roles. Unlisted actions are refused.
    """

    def has_permission(self, request, view) -> bool:
        if not super().has_permission(request, view):
            return False
        if hasattr(view, "action") and view.action is None:
            return True  # The viewset has no handler for this method, so DRF answers 405.
        roles = getattr(view, "allowed_roles", ())
        if isinstance(roles, dict):
            action = getattr(view, "action", None) or request.method.lower()
            if action in ("metadata", "options"):
                return True
            roles = roles.get(action, ())
        return request.user.role in roles
