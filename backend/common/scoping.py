from rest_framework.exceptions import PermissionDenied

from .permissions import ADMIN


def scope_to_branch(queryset, user, field: str = "branch"):
    """Administrators see every branch; other staff only see their own."""
    if user.role == ADMIN:
        return queryset
    if user.branch_id is None:
        return queryset.none()
    return queryset.filter(**{f"{field}_id" if field != "pk" else "pk": user.branch_id})


def ensure_branch_access(user, branch) -> None:
    if user.role != ADMIN and branch.pk != user.branch_id:
        raise PermissionDenied("You can only work with records in your own branch.")


class BranchScopedMixin:
    branch_field = "branch"

    def get_queryset(self):
        queryset = super().get_queryset()
        if getattr(self, "swagger_fake_view", False):
            return queryset.none()
        return scope_to_branch(queryset, self.request.user, self.branch_field)
