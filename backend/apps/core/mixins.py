from django.db import transaction
from rest_framework import serializers, status
from rest_framework.decorators import action
from rest_framework.response import Response


class ReorderMixin:
    """Adds POST <list>/reorder/ with {"ids": [3,1,2]} for drag-and-drop ordering."""

    @action(detail=False, methods=["post"])
    def reorder(self, request):
        ids = request.data.get("ids")
        if not isinstance(ids, list) or not all(isinstance(i, int) and not isinstance(i, bool) for i in ids):
            return Response({"detail": "ids must be a list of integers."}, status=status.HTTP_400_BAD_REQUEST)
        model = self.get_queryset().model
        with transaction.atomic():
            for position, pk in enumerate(ids):
                model.objects.filter(pk=pk).update(order=position)
        return Response({"detail": "Order updated."})
