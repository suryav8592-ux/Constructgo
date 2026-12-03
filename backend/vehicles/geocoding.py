"""Geocoding helper for ConstructGo vehicle locations.

Provides town, city, and district coordinate resolution for Kerala and
major Indian cities, enabling automatic proximity discovery even when an owner
manually types a location name without GPS hardware.
"""
from math import asin, cos, radians, sin, sqrt
import re

EARTH_RADIUS_KM = 6371.0088

# Comprehensive coordinates mapping for Kerala towns/districts and major Indian cities.
# Each entry maps lowercase normalized names/aliases to (latitude, longitude, district_name).
LOCATION_COORDINATES = {
    # Kozhikode (Calicut) District
    "kozhikode": (11.258753, 75.780410, "kozhikode"),
    "calicut": (11.258753, 75.780410, "kozhikode"),
    "payyoli": (11.523900, 75.642100, "kozhikode"),
    "vadakara": (11.608300, 75.591700, "kozhikode"),
    "badagara": (11.608300, 75.591700, "kozhikode"),
    "koyilandy": (11.439400, 75.698900, "kozhikode"),
    "quilandy": (11.439400, 75.698900, "kozhikode"),
    "feroke": (11.168300, 75.833600, "kozhikode"),
    "ramanattukara": (11.178900, 75.867200, "kozhikode"),
    "beypore": (11.179300, 75.808600, "kozhikode"),
    "kunnamangalam": (11.307500, 75.877800, "kozhikode"),
    "koduvally": (11.357500, 75.910300, "kozhikode"),
    "thamarassery": (11.417300, 75.933300, "kozhikode"),
    "balussery": (11.450300, 75.824200, "kozhikode"),
    "mavoor": (11.261900, 75.939200, "kozhikode"),
    "mukkam": (11.320600, 75.992800, "kozhikode"),
    "perambra": (11.597500, 75.753300, "kozhikode"),
    "thiruvambady": (11.383300, 76.016700, "kozhikode"),
    "nadapuram": (11.688300, 75.655800, "kozhikode"),
    "kuttiady": (11.646900, 75.766100, "kozhikode"),
    "kuttiyadi": (11.646900, 75.766100, "kozhikode"),

    # Malappuram District
    "malappuram": (11.050976, 76.071097, "malappuram"),
    "manjeri": (11.121500, 76.121400, "malappuram"),
    "tirur": (10.915700, 75.923400, "malappuram"),
    "kottakkal": (10.998400, 76.002800, "malappuram"),
    "perinthalmanna": (10.976000, 76.225500, "malappuram"),
    "kondotty": (11.147200, 75.965400, "malappuram"),
    "ponnani": (10.773300, 75.926200, "malappuram"),
    "nilambur": (11.277000, 76.227400, "malappuram"),
    "tanur": (10.976700, 75.865600, "malappuram"),
    "parappanangadi": (11.050400, 75.861700, "malappuram"),
    "valanchery": (10.887200, 76.071900, "malappuram"),
    "areacode": (11.233300, 76.050000, "malappuram"),

    # Kannur District
    "kannur": (11.874477, 75.370366, "kannur"),
    "thalassery": (11.748000, 75.489400, "kannur"),
    "tellicherry": (11.748000, 75.489400, "kannur"),
    "payyanur": (12.100600, 75.202300, "kannur"),
    "taliparamba": (12.043700, 75.358500, "kannur"),
    "mattannur": (11.928700, 75.578600, "kannur"),
    "iritty": (11.979300, 75.666900, "kannur"),
    "koothuparamba": (11.828500, 75.568300, "kannur"),
    "mahe": (11.700200, 75.534000, "kannur"),

    # Wayanad District
    "wayanad": (11.610300, 76.082700, "wayanad"),
    "kalpetta": (11.610300, 76.082700, "wayanad"),
    "sulthan bathery": (11.662700, 76.257000, "wayanad"),
    "mananthavady": (11.802200, 76.003300, "wayanad"),
    "vythiri": (11.550000, 76.040000, "wayanad"),
    "meppadi": (11.551600, 76.126400, "wayanad"),

    # Ernakulam / Kochi
    "kochi": (9.931233, 76.267304, "ernakulam"),
    "cochin": (9.931233, 76.267304, "ernakulam"),
    "ernakulam": (9.981636, 76.299884, "ernakulam"),
    "aluva": (10.107600, 76.351600, "ernakulam"),
    "kakkanad": (10.015900, 76.341900, "ernakulam"),
    "angamaly": (10.196000, 76.386000, "ernakulam"),
    "north paravur": (10.147200, 76.228600, "ernakulam"),
    "perumbavoor": (10.111500, 76.475400, "ernakulam"),
    "muvattupuzha": (9.981300, 76.578900, "ernakulam"),
    "kothamangalam": (10.061000, 76.626400, "ernakulam"),
    "tripunithura": (9.948900, 76.346800, "ernakulam"),
    "kalamassery": (10.046900, 76.319700, "ernakulam"),

    # Thrissur District
    "thrissur": (10.527642, 76.214435, "thrissur"),
    "trichur": (10.527642, 76.214435, "thrissur"),
    "guruvayur": (10.594600, 76.040300, "thrissur"),
    "chavakkad": (10.589800, 76.027000, "thrissur"),
    "kunnamkulam": (10.651700, 76.071700, "thrissur"),
    "chalakudy": (10.307000, 76.333200, "thrissur"),
    "kodungallur": (10.228900, 76.196500, "thrissur"),
    "irinjalakuda": (10.343200, 76.204600, "thrissur"),

    # Palakkad District
    "palakkad": (10.786730, 76.654793, "palakkad"),
    "palghat": (10.786730, 76.654793, "palakkad"),
    "ottapalam": (10.771900, 76.378900, "palakkad"),
    "shoranur": (10.763400, 76.275900, "palakkad"),
    "chittur": (10.697400, 76.719700, "palakkad"),
    "mannarkkad": (10.989200, 76.457800, "palakkad"),

    # Kasaragod District
    "kasaragod": (12.499600, 74.986900, "kasaragod"),
    "kasargod": (12.499600, 74.986900, "kasaragod"),
    "kanhangad": (12.315500, 75.093800, "kasaragod"),
    "nileshwar": (12.257200, 75.132800, "kasaragod"),

    # Other Kerala Districts
    "thiruvananthapuram": (8.524139, 76.936638, "thiruvananthapuram"),
    "trivandrum": (8.524139, 76.936638, "thiruvananthapuram"),
    "kollam": (8.893212, 76.614140, "kollam"),
    "quilon": (8.893212, 76.614140, "kollam"),
    "alappuzha": (9.498067, 76.338848, "alappuzha"),
    "alleppey": (9.498067, 76.338848, "alappuzha"),
    "kottayam": (9.591567, 76.522153, "kottayam"),
    "idukki": (9.849400, 76.980600, "idukki"),
    "pathanamthitta": (9.264758, 76.787042, "pathanamthitta"),

    # Major Indian Metros
    "pune": (18.520430, 73.856744, "pune"),
    "mumbai": (19.076090, 72.877426, "mumbai"),
    "nashik": (19.997453, 73.789802, "nashik"),
    "bangalore": (12.971599, 77.594563, "bangalore"),
    "bengaluru": (12.971599, 77.594563, "bangalore"),
    "chennai": (13.082680, 80.270718, "chennai"),
    "hyderabad": (17.385044, 78.486671, "hyderabad"),
    "delhi": (28.613939, 77.209021, "delhi"),
    "new delhi": (28.613939, 77.209021, "delhi"),
    "kolkata": (22.572646, 88.363895, "kolkata"),
    "coimbatore": (11.016844, 76.955832, "coimbatore"),
    "mangalore": (12.914142, 74.855956, "mangalore"),
    "mangaluru": (12.914142, 74.855956, "mangalore"),
    "mysore": (12.295810, 76.639381, "mysore"),
    "mysuru": (12.295810, 76.639381, "mysore"),
}

# District reference centroids for reverse district detection
DISTRICT_CENTROIDS = {
    "kozhikode": (11.258753, 75.780410),
    "malappuram": (11.050976, 76.071097),
    "kannur": (11.874477, 75.370366),
    "wayanad": (11.610300, 76.082700),
    "ernakulam": (9.981636, 76.299884),
    "thrissur": (10.527642, 76.214435),
    "palakkad": (10.786730, 76.654793),
    "kasaragod": (12.499600, 74.986900),
    "thiruvananthapuram": (8.524139, 76.936638),
    "kollam": (8.893212, 76.614140),
    "alappuzha": (9.498067, 76.338848),
    "kottayam": (9.591567, 76.522153),
    "idukki": (9.849400, 76.980600),
    "pathanamthitta": (9.264758, 76.787042),
    "pune": (18.520430, 73.856744),
    "mumbai": (19.076090, 72.877426),
    "nashik": (19.997453, 73.789802),
}


def normalize_location_text(text: str) -> str:
    """Normalize input location string for lookup."""
    if not text:
        return ""
    text = text.lower()
    # Replace separators with spaces
    text = re.sub(r"[,/|;_\-]+", " ", text)
    # Collapse multiple whitespaces
    return " ".join(text.split())


def geocode_location(location_str: str):
    """Geocode a location string to (latitude, longitude, district).

    First inspects exact tokens from the string (e.g. 'payyoli,kozhikode' -> 'payyoli', 'kozhikode').
    Towns take precedence over wider district names so that 'payyoli,kozhikode' resolves
    to Payyoli's exact coordinates.

    Returns:
        (latitude, longitude, district_name) or None if no match is found.
    """
    if not location_str:
        return None

    normalized = normalize_location_text(location_str)
    tokens = [token.strip() for token in normalized.split() if len(token.strip()) >= 3]

    # 1. Exact match on full normalized text
    if normalized in LOCATION_COORDINATES:
        return LOCATION_COORDINATES[normalized]

    # 2. Check each token. Town entries take precedence over district names.
    matched_entry = None
    for token in tokens:
        if token in LOCATION_COORDINATES:
            entry = LOCATION_COORDINATES[token]
            # If the token is a specific town (token != entry[2]), prioritize it immediately
            if token != entry[2]:
                return entry
            matched_entry = entry

    if matched_entry:
        return matched_entry

    # 3. Substring check: search for known town names inside normalized string
    # Sort keys by length descending so longer town names match first
    sorted_keys = sorted(LOCATION_COORDINATES.keys(), key=len, reverse=True)
    for key in sorted_keys:
        if key in normalized:
            entry = LOCATION_COORDINATES[key]
            if key != entry[2]:
                return entry
            if not matched_entry:
                matched_entry = entry

    return matched_entry


def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate Haversine distance in kilometers between two points."""
    lat_diff = radians(lat2 - lat1)
    lon_diff = radians(lon2 - lon1)
    h = (
        sin(lat_diff / 2) ** 2
        + cos(radians(lat1)) * cos(radians(lat2)) * sin(lon_diff / 2) ** 2
    )
    return 2 * EARTH_RADIUS_KM * asin(sqrt(min(1.0, max(0.0, h))))


def get_district_for_coords(latitude: float, longitude: float, max_km: float = 60.0):
    """Identify the nearest district name for given coordinates within max_km radius."""
    nearest_district = None
    nearest_distance = float("inf")

    for district, (d_lat, d_lon) in DISTRICT_CENTROIDS.items():
        dist = haversine_distance(latitude, longitude, d_lat, d_lon)
        if dist < nearest_distance:
            nearest_distance = dist
            nearest_district = district

    if nearest_distance <= max_km:
        return nearest_district
    return None
