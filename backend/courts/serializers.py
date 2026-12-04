from decimal import Decimal
import json

from django.http import QueryDict
from django.utils.datastructures import MultiValueDict
from rest_framework import serializers

from .models import Court, CourtImage


class CourtImageSerializer(serializers.ModelSerializer):
    """Gallery image serializer for indoor cricket arenas."""

    class Meta:
        model = CourtImage
        fields = ('id', 'court', 'image', 'is_primary')
        read_only_fields = ('id', 'court')


class CourtSerializer(serializers.ModelSerializer):
    """Arena serializer with explicit field allowlist and owner read-only guards."""

    images = CourtImageSerializer(many=True, read_only=True)
    owner_name = serializers.ReadOnlyField(source='owner.username')

    class Meta:
        model = Court
        fields = (
            'id',
            'owner',
            'owner_name',
            'name',
            'description',
            'address',
            'city',
            'price_per_hour',
            'opening_time',
            'closing_time',
            'operating_days',
            'main_image',
            'gallery',
            'has_ac',
            'has_parking',
            'turf_type',
            'average_rating',
            'total_reviews',
            'images',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'owner',
            'owner_name',
            'average_rating',
            'total_reviews',
            'created_at',
            'updated_at',
        )

    def validate_price_per_hour(self, value):
        if value is not None and value < Decimal('0.00'):
            raise serializers.ValidationError('Price per hour cannot be negative.')
        return value

    def to_internal_value(self, data):
        if isinstance(data, (QueryDict, MultiValueDict)):
            mutable_data = data.dict()
        else:
            mutable_data = data.copy() if hasattr(data, 'copy') else dict(data)

        if 'operating_days' in mutable_data:
            val = mutable_data['operating_days']
            if isinstance(val, str):
                try:
                    mutable_data['operating_days'] = json.loads(val)
                except (ValueError, TypeError):
                    mutable_data['operating_days'] = [d.strip() for d in val.split(',') if d.strip()]
        return super().to_internal_value(mutable_data)
