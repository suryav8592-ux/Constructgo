DEMO_VEHICLE_PHOTOS = {
    "Demo JCB 3DX Backhoe Loader": "/images/vehicles/demo-backhoe.jpg",
    "Demo Hydraulic Excavator": "/images/vehicles/demo-excavator.jpg",
    "Demo Tipper Truck": "/images/vehicles/demo-tipper.jpg",
}


def get_vehicle_photo_url(vehicle, request=None):
    if vehicle.photo:
        url = vehicle.photo.url
        return request.build_absolute_uri(url) if request else url
    if vehicle.photo_url:
        return vehicle.photo_url
    if vehicle.owner.username == "constructgo_demo_fleet":
        return DEMO_VEHICLE_PHOTOS.get(vehicle.name, "")
    return ""
