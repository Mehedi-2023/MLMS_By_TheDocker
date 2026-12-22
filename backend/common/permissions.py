from rest_framework.permissions import BasePermission


class HasRolePermission(BasePermission):
    allowed_roles: tuple[str, ...] = ()

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not user or not user.is_authenticated or not user.is_active:
            return False
        roles = getattr(view, "allowed_roles", self.allowed_roles)
        if not roles:
            return True
        return user.role in roles


class IsAdministrator(HasRolePermission):
    allowed_roles = ("Administrator",)


class IsApprovingOfficerOrAdmin(HasRolePermission):
    allowed_roles = ("Administrator", "Approving Officer")


class IsFieldOrCashierStaff(HasRolePermission):
    allowed_roles = ("Administrator", "Field Officer", "Cashier / Collection Staff")
