from django.contrib import admin
from .models import Booking, Payment, Report, Review

admin.site.register(Booking)
admin.site.register(Payment)
admin.site.register(Review)
admin.site.register(Report)
