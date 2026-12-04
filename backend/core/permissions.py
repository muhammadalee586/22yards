from rest_framework import permissions


class IsAdminRole(permissions.BasePermission):
    """Allow access only to authenticated ADMIN users."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and getattr(request.user, 'role', None) == 'ADMIN'
        )


class IsAdminOrReadOnly(permissions.BasePermission):
    """Allow read-only access to anyone and writes only to ADMIN users."""

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return bool(
            request.user
            and request.user.is_authenticated
            and getattr(request.user, 'role', None) == 'ADMIN'
        )


class IsOwnerRoleOrReadOnly(permissions.BasePermission):
    """Allow safe methods to anyone and POST creation to OWNER or ADMIN users."""

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        if request.method == 'POST':
            return bool(
                request.user
                and request.user.is_authenticated
                and getattr(request.user, 'role', None) in ['OWNER', 'ADMIN']
            )
        return False


class IsObjectOwnerOrAdmin(permissions.BasePermission):
    """Restrict access to the resource owner, associated court owner, or ADMIN."""

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user or not user.is_authenticated:
            return False

        if getattr(user, 'role', None) == 'ADMIN':
            return True

        owner = getattr(obj, 'owner', None) or getattr(obj, 'user', None)
        if owner == user:
            return True

        court = getattr(obj, 'court', None)
        if court and getattr(court, 'owner', None) == user:
            return True

        return False


class IsAuthorOrAdmin(permissions.BasePermission):
    """Restrict object access strictly to the author (obj.user) or an ADMIN."""

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if getattr(user, 'role', None) == 'ADMIN':
            return True
        return getattr(obj, 'user', None) == user
