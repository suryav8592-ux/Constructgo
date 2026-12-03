"""
ConstructGo AI Assistant - Domain Knowledge Base and Advanced NLP Matching Engine.
Contains rich civil engineering domain intelligence for construction equipment,
regional availability (Kerala & Indian metros), strict 50 km GPS radius rules,
admin document verification, booking lifecycles, dynamic pricing, and troubleshooting.
"""

import re
from typing import List, Dict, Optional, Tuple, Any

# ============================================================================
# COMPREHENSIVE CONSTRUCTGO DOMAIN TRAINING DATA
# ============================================================================

KNOWLEDGE_BASE: Dict[str, Any] = {
    "equipment": {
        "jcb_backhoe": {
            "title": "JCB & Backhoe Loaders (JCB 3DX / 4DX / Super)",
            "keywords": ["jcb", "backhoe", "loader", "3dx", "4dx", "digger", "trench", "trenching", "foundation digging"],
            "hourly_min": 1500,
            "hourly_max": 2000,
            "daily_min": 11000,
            "daily_max": 15000,
            "rate_hourly": "₹1,500 - ₹2,000 / hr",
            "rate_daily": "₹11,000 - ₹15,000 / day (8-hr shift)",
            "specs": "Engine: 76 HP Turbo | Front loader bucket: 1.1 m³ | Rear backhoe bucket: 0.26 m³ | Max digging depth: 4.77 meters | 4WD / 2WD options.",
            "applications": "Residential foundation excavation, drainage & utility trenching, site clearance, road shoulder repair, backfilling, loading tippers.",
            "summary": (
                "**JCB / Backhoe Loaders (JCB 3DX & 4DX)**\n"
                "- **Typical Rental Rates:** ₹1,500 - ₹2,000/hr | ₹11,000 - ₹15,000/day (8-hr shift)\n"
                "- **Key Specifications:** 76 HP turbo engine, 1.1 m³ loader bucket, 0.26 m³ backhoe bucket, max digging depth 4.77 m.\n"
                "- **Best For:** Residential foundation digging, electrical/plumbing trenching, site levelling, and material loading.\n"
                "- **Inclusions:** Certified operator and operating diesel fuel included (standard Wet Lease).\n"
                "- **Min Booking:** Usually 2 to 3 hours minimum."
            ),
        },
        "excavator": {
            "title": "Hydraulic Excavators (Tracked / Crawler 7T - 22T)",
            "keywords": [
                "excavator", "poclaim", "hitachi", "komatsu", "caterpillar",
                "heavy digger", "earthmoving", "demolition", "crawler", "sany", "kobelco", "volvo"
            ],
            "hourly_min": 2200,
            "hourly_max": 3500,
            "daily_min": 16000,
            "daily_max": 24000,
            "rate_hourly": "₹2,200 - ₹3,500 / hr",
            "rate_daily": "₹16,000 - ₹24,000 / day (8-hr shift)",
            "specs": "Operating weight: 7 Ton to 22 Ton | Bucket capacity: 0.5 to 1.2 m³ | 360° slew rotation | Steel crawler tracks.",
            "applications": "Deep basement excavation, mass earthmoving, rock breaking (with breaker attachment), river desilting, heavy structural demolition.",
            "summary": (
                "**Hydraulic Excavators (7T - 22T Crawler / Tracked)**\n"
                "- **Typical Rental Rates:** ₹2,200 - ₹3,500/hr | ₹16,000 - ₹24,000/day\n"
                "- **Key Specifications:** 0.8 - 1.2 m³ heavy-duty bucket, 360° continuous swing, heavy-duty crawler tracks for rough terrain & wet clay.\n"
                "- **Best For:** Deep multi-level basement excavation, canal dredging, hillside road cutting, and large-scale site development.\n"
                "- **Attachments:** Hydraulic rock breaker (chisel) and demolition shear attachments available on request."
            ),
        },
        "crane": {
            "title": "Mobile Cranes & Hydra Pick-and-Carry Cranes (12T - 50T)",
            "keywords": [
                "crane", "hydra", "lift", "lifting", "hoist", "telescopic", "boom",
                "farana", "rigging", "truss", "steel girder", "heavy lift"
            ],
            "hourly_min": 2500,
            "hourly_max": 4500,
            "daily_min": 18000,
            "daily_max": 32000,
            "rate_hourly": "₹2,500 - ₹4,500 / hr",
            "rate_daily": "₹18,000 - ₹32,000 / day",
            "specs": "Lifting capacity: 12 Ton to 50 Ton | Telescopic boom extension: 10m to 35m | Hydraulic outriggers with Safe Load Indicators (SLI).",
            "applications": "Erecting structural steel beams, roof trusses, precast concrete slabs, unloading heavy generators/machinery, rooftop water tanks & HVAC installation.",
            "summary": (
                "**Mobile & Hydra Cranes (12T - 50T Capacity)**\n"
                "- **Typical Rental Rates:** ₹2,500 - ₹4,500/hr | ₹18,000 - ₹32,000/day\n"
                "- **Key Specifications:** Telescopic hydraulic boom (10m - 35m extension), Safe Load Indicator (SLI), hydraulic outriggers.\n"
                "- **Best For:** Industrial steel erection, precast slab placement, heavy plant machinery unloading, rooftop AC plant installation.\n"
                "- **Safety Standards:** Certified rigging crew, verified load charts, and annual fitness certification required."
            ),
        },
        "tipper": {
            "title": "Tipper Trucks & Heavy Dumpers (10T - 25T Payload)",
            "keywords": [
                "tipper", "dumper", "dump truck", "lorry", "hauling", "debris",
                "gravel", "sand", "aggregate", "muck", "spoil", "waste disposal"
            ],
            "hourly_min": 1200,
            "hourly_max": 1800,
            "daily_min": 9000,
            "daily_max": 14000,
            "rate_hourly": "₹1,200 - ₹1,800 / hr",
            "rate_daily": "₹9,000 - ₹14,000 / day",
            "specs": "Payload capacity: 10 to 25 Metric Tons | 6-wheeler (10T), 10-wheeler (16T), 12-wheeler (25T) | Hydraulic rear tipping body.",
            "applications": "Transporting excavated muck, river sand, M-sand, blue metal aggregates, site debris clearing, and road paving asphalt transit.",
            "summary": (
                "**Tipper Trucks / Dumpers (10T - 25T Capacity)**\n"
                "- **Typical Rental Rates:** ₹1,200 - ₹1,800/hr | ₹9,000 - ₹14,000/day\n"
                "- **Key Specifications:** 10m³ to 16m³ hydraulic tipping bed, 6-wheeler, 10-wheeler, and 12-wheeler heavy chassis (Tata, Ashok Leyland, BharatBenz).\n"
                "- **Best For:** Hauling excavated dirt from basement sites, aggregate & sand supply, road ballast transit, and debris disposal."
            ),
        },
        "compactor": {
            "title": "Vibratory Soil Compactors & Road Rollers (10T - 12T)",
            "keywords": [
                "compactor", "roller", "road roller", "soil compactor", "asphalt roller",
                "vibratory", "paving", "subgrade", "compaction"
            ],
            "hourly_min": 1500,
            "hourly_max": 2200,
            "daily_min": 11000,
            "daily_max": 16000,
            "rate_hourly": "₹1,500 - ₹2,200 / hr",
            "rate_daily": "₹11,000 - ₹16,000 / day",
            "specs": "Operating weight: 10T - 12T single drum vibratory soil compactor, or tandem double drum for asphalt road paving.",
            "applications": "Subgrade soil compaction, embankment stabilization, gravel road base preparation, industrial floor slab base, and asphalt paving.",
            "summary": (
                "**Vibratory Soil Compactors & Road Rollers (10T - 12T)**\n"
                "- **Typical Rental Rates:** ₹1,500 - ₹2,200/hr | ₹11,000 - ₹16,000/day\n"
                "- **Key Specifications:** High-amplitude vibratory drum, hydrostatic drive, automatic compaction frequency.\n"
                "- **Best For:** Compacting red soil & gravel road bases, warehouse foundation beds, parking lots, and asphalt road finishing."
            ),
        },
        "concrete_mixer": {
            "title": "Transit Concrete Mixers & Concrete Line Pumps",
            "keywords": [
                "concrete", "mixer", "transit mixer", "cement", "slump", "pouring",
                "batching", "rmc", "roof slab", "column casting"
            ],
            "hourly_min": 1800,
            "hourly_max": 2500,
            "daily_min": 14000,
            "daily_max": 20000,
            "rate_hourly": "₹1,800 - ₹2,500 / hr",
            "rate_daily": "₹14,000 - ₹20,000 / day",
            "specs": "Drum capacity: 6 m³ to 7 m³ | Continuous spiral anti-segregation blades | Fast hydraulic discharge chute.",
            "applications": "Transporting and pouring Ready-Mix Concrete (RMC) for foundation footings, reinforced columns, beams, bridge decks, and roof slabs.",
            "summary": (
                "**Transit Concrete Mixers (6m³ - 7m³ Drum)**\n"
                "- **Typical Rental Rates:** ₹1,800 - ₹2,500/hr | ₹14,000 - ₹20,000/day\n"
                "- **Key Specifications:** 6m³ - 7m³ rotating drum with spiral anti-segregation blades, water pressure washing system.\n"
                "- **Best For:** House roof slab casting, foundation raft concrete, commercial structural pillars, and bridge decks."
            ),
        },
        "tractor": {
            "title": "Heavy Duty Tractors with Earthwork Trolleys & Blades",
            "keywords": [
                "tractor", "trolley", "leveller", "cultivator", "rotavator",
                "farming", "farm", "agriculture", "small carting"
            ],
            "hourly_min": 800,
            "hourly_max": 1200,
            "daily_min": 6000,
            "daily_max": 9000,
            "rate_hourly": "₹800 - ₹1,200 / hr",
            "rate_daily": "₹6,000 - ₹9,000 / day",
            "specs": "Engine: 45 HP to 60 HP (Mahindra / Swaraj / John Deere) | Hydraulic rear tipping trolley | Reversible levelling blade attachment.",
            "applications": "Agricultural land preparation, rural plot levelling, small aggregate transport, internal site carting, and farm road maintenance.",
            "summary": (
                "**Tractors with Tipping Trolleys & Levellers (45HP - 60HP)**\n"
                "- **Typical Rental Rates:** ₹800 - ₹1,200/hr | ₹6,000 - ₹9,000/day\n"
                "- **Key Specifications:** 45-60 HP diesel engine, heavy-duty hydraulic tipping trolley, rear scraper blade.\n"
                "- **Best For:** Small plot levelling, garden soil carting, rural agricultural earthmoving, and short-haul material transport."
            ),
        },
        "motor_grader": {
            "title": "Motor Graders (Road Surface Levelling)",
            "keywords": ["grader", "motor grader", "surface levelling", "road grading", "sub base", "camber"],
            "hourly_min": 2500,
            "hourly_max": 3800,
            "daily_min": 19000,
            "daily_max": 28000,
            "rate_hourly": "₹2,500 - ₹3,800 / hr",
            "rate_daily": "₹19,000 - ₹28,000 / day",
            "specs": "12 ft - 14 ft moldboard blade | Articulated frame steering | Hydraulic pitch & tilt control.",
            "applications": "Spreading road base aggregate, grading highway camber, ditch cutting, airport runway base preparation.",
            "summary": (
                "**Motor Graders (12ft - 14ft Moldboard)**\n"
                "- **Typical Rental Rates:** ₹2,500 - ₹3,800/hr | ₹19,000 - ₹28,000/day\n"
                "- **Key Specifications:** Precision hydraulic blade adjustment, articulated steering for tight turning radius.\n"
                "- **Best For:** Road sub-base spreading, highway slope grading, and airport taxiway levelling."
            ),
        },
        "rock_breaker": {
            "title": "Hydraulic Rock Breakers / Chisel Attachments",
            "keywords": ["rock breaker", "breaker", "rock breaking", "chisel", "hard rock", "granite", "stone breaking"],
            "hourly_min": 2800,
            "hourly_max": 4200,
            "daily_min": 21000,
            "daily_max": 30000,
            "rate_hourly": "₹2,800 - ₹4,200 / hr",
            "rate_daily": "₹21,000 - ₹30,000 / day",
            "specs": "Impact energy: 3,000 to 5,500 Joules | Operating pressure: 160-180 bar | Chisel diameter: 120mm - 150mm.",
            "applications": "Demolishing hard granite bedrock, breaking old concrete foundations, quarry excavation, hillside rock benching.",
            "summary": (
                "**Hydraulic Rock Breaker (Excavator Attachment)**\n"
                "- **Typical Rental Rates:** ₹2,800 - ₹4,200/hr | ₹21,000 - ₹30,000/day\n"
                "- **Key Specifications:** Mounted on 14T-22T crawler excavator, heavy molybdenum steel moil chisel, nitrogen-cushioned piston.\n"
                "- **Best For:** Breaking hard granite rock in basement excavations, concrete foundation demolition, and trenching in rocky terrain."
            ),
        },
    },

    "task_recommendations": {
        "basement_digging": {
            "keywords": ["basement", "deep foundation", "foundation digging", "house foundation", "digging", "excavating basement"],
            "summary": (
                "🏗️ **Equipment Recommendation for Basement & Foundation Digging:**\n"
                "• **For Residential Houses (1-3 floors):** A **JCB 3DX Backhoe Loader** (₹1,500-₹2,000/hr) is ideal for shallow foundations, strip footings, and boundary walls.\n"
                "• **For Deep Basements (5m+ depth or rocky ground):** A **14T to 20T Hydraulic Excavator** (₹2,200-₹3,500/hr) is required for high digging reach, high bucket capacity, and heavy breakout force.\n"
                "• **For Soil Disposal:** Pair the excavator with **1 or 2 Tipper Trucks** (₹1,200-₹1,800/hr) to transport the excavated mud away immediately."
            ),
        },
        "pipe_trenching": {
            "keywords": ["trench", "trenching", "pipe", "pipeline", "cable", "sewage line", "drainage"],
            "summary": (
                "⛏️ **Equipment Recommendation for Pipe & Utility Trenching:**\n"
                "• **Top Choice:** **JCB Backhoe Loader** fitted with a narrow **0.3m (1 ft) or 0.45m trenching bucket**.\n"
                "• **Rate:** ₹1,500 - ₹2,000/hr.\n"
                "• **Why:** Mobile wheeled machine that moves along roads, digs clean straight trenches up to 4.7m deep, and quickly backfills the trench using its front loader bucket."
            ),
        },
        "lifting_beams": {
            "keywords": ["lift beam", "lifting steel", "roof truss", "pillar", "girder", "hoist", "unloading heavy", "water tank lift"],
            "summary": (
                "🏗️ **Equipment Recommendation for Heavy Lifting & Erection:**\n"
                "• **For Site Fabrication & Transport:** **Hydra Pick-and-Carry Crane (12T - 14T)** (₹2,500-₹3,200/hr). Perfect for unloading trucks, shifting steel beams, and erecting trusses.\n"
                "• **For High Multi-Story Lifts:** **Telescopic Mobile Crane (25T - 50T)** (₹3,500-₹4,500/hr) with hydraulic outriggers for maximum stability and 30m+ reach."
            ),
        },
        "road_construction": {
            "keywords": ["road", "road making", "paving", "subgrade", "asphalt", "roller needed", "soil compaction"],
            "summary": (
                "🛣️ **Equipment Recommendation for Road Works & Paving:**\n"
                "• **Base Levelling:** **Motor Grader** (₹2,500-₹3,800/hr) to cut camber and spread aggregate evenly.\n"
                "• **Soil & Base Compaction:** **10T-12T Single Drum Vibratory Soil Compactor** (₹1,500-₹2,200/hr).\n"
                "• **Asphalt Finishing:** **Tandem Double Drum Roller** (₹1,800-₹2,400/hr) for a smooth tarmac finish."
            ),
        },
        "rock_breaking_job": {
            "keywords": ["rock breaking", "hard rock", "granite", "stone breaking", "breaker needed", "blasting alternative"],
            "summary": (
                "💥 **Equipment Recommendation for Rock & Granite Breaking:**\n"
                "• **Machine:** **Crawler Excavator equipped with Hydraulic Rock Breaker (Chisel)**.\n"
                "• **Rate:** ₹2,800 - ₹4,200/hr.\n"
                "• **Why:** Delivers 4,000+ Joules of hydraulic impact power to fracture granite bedrock without dangerous chemical blasting."
            ),
        },
        "roof_slab_casting": {
            "keywords": ["roof slab", "slab casting", "concrete pouring", "rmc", "casting", "ready mix"],
            "summary": (
                "🏢 **Equipment Recommendation for Roof Slab & Concrete Casting:**\n"
                "• **Transport:** **Transit Concrete Mixers (6m³ - 7m³)** (₹1,800-₹2,500/hr) to deliver ready-mix concrete from the batching plant without slump loss.\n"
                "• **Pumping to Upper Floors:** **Stationary Concrete Line Pump or Boom Placer** to pump concrete directly onto the slab reinforcement."
            ),
        },
    },

    "regional_and_radius": {
        "kerala_service_coverage": {
            "keywords": [
                "kerala", "calicut", "kozhikode", "payyoli", "vadakara", "koyilandy",
                "malappuram", "manjeri", "tirur", "kannur", "thalassery", "kochi",
                "cochin", "ernakulam", "aluva", "thrissur", "palakkad", "kottayam",
                "alappuzha", "kollam", "trivandrum", "thiruvananthapuram", "kasaragod", "wayanad"
            ],
            "summary": (
                "🌴 **ConstructGo Service Coverage in Kerala & Nearby Regions:**\n"
                "- ConstructGo has active equipment networks across all Kerala districts:\n"
                "  • **North Kerala:** Kozhikode (Calicut, Payyoli, Vadakara, Koyilandy, Feroke), Kannur, Thalassery, Kasaragod, Wayanad.\n"
                "  • **Central Kerala:** Malappuram (Manjeri, Tirur), Thrissur, Palakkad, Ernakulam / Kochi (Aluva, Kakkanad, Angamaly).\n"
                "  • **South Kerala:** Kottayam, Alappuzha, Kollam, Thiruvananthapuram (Trivandrum).\n\n"
                "📍 **Strict 50 km Radius Policy:**\n"
                "ConstructGo enforces a strict **50 km maximum radius** from your project site. When you enter a location (e.g. Payyoli or Calicut) or click **'Use My Current Location'**, only machines stationed within 50 km are displayed.\n"
                "- This ensures the operator can reach your site within 1-2 hours and saves you expensive mobilization transport fees!"
            ),
        },
        "radius_policy_explanation": {
            "keywords": ["50 km", "radius", "distance limit", "why 50 km", "how many km", "far away", "show distance", "distance to vehicle"],
            "summary": (
                "📏 **ConstructGo 50 km Proximity & Distance Rules:**\n"
                "1. **Distance Display:** On the Customer Dashboard, every vehicle card displays the exact road distance (e.g., *'Distance: 14.2 km'*) so you know how close the machine is before booking.\n"
                "2. **Strict 50 km Ceiling:** Vehicles stationed more than 50 km away are **never shown**.\n"
                "3. **Why this rule exists:** Heavy machinery moves at slow speeds (15-25 km/h) or requires commercial low-bed trailers costing thousands of rupees. Restricting matches to 50 km guarantees rapid dispatch and lowest mobilization costs.\n"
                "4. **Automatic Detection:** Simply click **'Use My Current Location'** when booking, and ConstructGo automatically calculates geodesic distance using your device GPS."
            ),
        },
    },

    "owner_and_admin_verification": {
        "admin_document_verification": {
            "keywords": [
                "pending approval", "admin approve", "document verification", "verification status",
                "why vehicle pending", "approve vehicle", "rc verification", "documents needed"
            ],
            "summary": (
                "🛡️ **Admin Document Verification & Approval Process:**\n"
                "1. **Individual Vehicle Review:** Whenever an equipment owner adds a new machine, it is marked as **'Pending Document Verification'**.\n"
                "2. **What Admin Verifies:** The ConstructGo administrator inspects the uploaded:\n"
                "   • **Vehicle RC Book** (Registration Certificate proving legal ownership)\n"
                "   • **Fitness Certificate (FC)** (valid roadworthiness and machinery safety)\n"
                "   • **Commercial Insurance Policy** (active third-party / comprehensive coverage)\n"
                "   • **Vehicle Photographs** (clear view of machine condition)\n"
                "3. **Customer Protection:** A vehicle becomes visible to customers within 50 km **only after Admin approval**. This ensures every machine on ConstructGo is safe, legally compliant, and genuine.\n"
                "4. **Approval Turnaround:** Admin verification is usually completed within **2 to 6 business hours**."
            ),
        },
        "how_to_list_vehicle": {
            "keywords": ["how to add vehicle", "list machine", "owner onboarding", "register vehicle", "start earning", "fleet owner"],
            "summary": (
                "🚜 **How to List Your Equipment as an Owner:**\n"
                "1. **Register:** Sign up on ConstructGo and select the **'Vehicle Owner'** role.\n"
                "2. **Open Dashboard:** Go to your **Owner Dashboard** and click **'＋ Add Vehicle'**.\n"
                "3. **Vehicle Details:** Provide the vehicle name, category (JCB, Excavator, Crane, etc.), hourly rate, and daily rate.\n"
                "4. **Set Garage Location:** Type your address or click **'Detect Current Location'** for instant GPS coordinates.\n"
                "5. **Upload Verification Docs:** Upload a clear photo of the machine and the official RC Book / Fitness Certificate PDF/image.\n"
                "6. **Admin Review:** Once submitted, our admin team reviews your documents and approves the listing.\n"
                "7. **Receive Bookings:** Accept nearby customer requests (within 50 km) and track earnings directly in your dashboard!"
            ),
        },
    },

    "booking_and_payment_guide": {
        "booking_workflow": {
            "keywords": ["how to book", "booking process", "booking steps", "rent steps", "request machine"],
            "summary": (
                "📋 **Step-by-Step Guide to Booking Equipment on ConstructGo:**\n"
                "1. **Browse Fleet:** Log in as a customer and browse available machines.\n"
                "2. **Check Distance & Rates:** Review the distance in km (must be within 50 km) and check hourly vs. daily rates.\n"
                "3. **Click 'Book Now':** Choose your duration (Per Hour or Per Day) and enter the work start date & time.\n"
                "4. **Set Site Location:** Type the work site address or click **'Use My Current Location'** for instant GPS positioning.\n"
                "5. **Wait for Owner Confirmation:** The owner receives an instant alert and confirms machine availability.\n"
                "6. **Secure Payment:** Pay via in-app UPI, Net Banking, or choose Cash on Delivery.\n"
                "7. **Live GPS Tracking:** Once dispatched, watch the machine travel to your site with real-time route tracking!"
            ),
        },
        "payment_methods": {
            "keywords": ["payment", "pay", "upi", "gpay", "phonepe", "bank transfer", "cash", "billing", "settlement"],
            "summary": (
                "💳 **ConstructGo Payment Options & Settlement:**\n"
                "• **Instant Online UPI:** Pay directly via Google Pay, PhonePe, Paytm, or BHIM using your UPI ID.\n"
                "• **Direct Bank Transfer:** NEFT / RTGS / IMPS transfer with reference/UTR confirmation.\n"
                "• **Debit / Credit Cards & Net Banking:** Supported via secure payment gateway.\n"
                "• **Cash Settlement on Site:** Pay the equipment operator directly upon machine arrival against an official digital receipt.\n"
                "• **Owner Earnings:** Equipment owners view accumulated net earnings directly in their Owner Dashboard."
            ),
        },
        "cancellation_and_safety": {
            "keywords": ["cancellation", "cancel booking", "refund", "breakdown", "safety", "operator included", "wet lease", "dry lease"],
            "summary": (
                "🛡️ **ConstructGo Cancellation, Safety & Lease Terms:**\n"
                "• **Cancellation Policy:** 100% free cancellation if cancelled before owner acceptance. If cancelled after equipment dispatch, standard mobilization transit fees may apply.\n"
                "• **Certified Operators:** Every machine includes an experienced, licensed operator (Wet Lease).\n"
                "• **Operating Fuel:** Hourly and daily bookings include standard operating diesel fuel.\n"
                "• **Breakdowns:** In case of mechanical failure, the owner must provide a replacement machine or issue a prorated refund for unworked hours."
            ),
        },
    },

    "troubleshooting": {
        "token_not_valid": {
            "keywords": ["token_not_valid", "token not valid", "given token not valid", "login error", "session expired"],
            "summary": (
                "🔑 **Troubleshooting 'token_not_valid' Error:**\n"
                "• **Cause:** This error occurs when your JWT authentication security session expires after prolonged inactivity.\n"
                "• **ConstructGo Solution:** ConstructGo uses **7-day access tokens** and **automatic silent refresh**.\n"
                "• **Quick Fix:** If you see this error, simply log out and log back in once. Your new session token will be saved and automatically renewed."
            ),
        },
        "vehicle_not_showing": {
            "keywords": ["vehicle not showing", "cannot see vehicle", "vehicle invisible", "machine not appearing", "gps not working"],
            "summary": (
                "🔍 **Why a Vehicle Might Not Appear on Customer Side:**\n"
                "1. **50 km Radius Ceiling:** ConstructGo only shows vehicles within **50 km** of the customer's work location. If the machine garage is 51+ km away, it will not be listed.\n"
                "2. **Admin Approval Pending:** If the owner recently added the vehicle, the admin must first verify the RC/Fitness documents and click **'Approve'** in the Admin Dashboard.\n"
                "3. **Location Coordinate Check:** Ensure the customer clicked **'Use My Current Location'** or entered a valid site address so coordinates can be matched.\n"
                "4. **Category Filter:** Check if category filters (e.g. JCB vs Excavator) are active on the dashboard."
            ),
        },
    },
}


# ============================================================================
# HELPER FUNCTIONS & INTENT MATCHER
# ============================================================================

def calculate_dynamic_cost(clean_query: str, matched_eq_data: Dict[str, Any]) -> Optional[str]:
    """
    Calculates estimated rental cost based on parsed duration (hours or days)
    from natural language questions.
    Example: "how much for 4 hours of JCB" -> calculates ₹1,500*4 to ₹2,000*4.
    """
    hourly_min = matched_eq_data.get("hourly_min", 0)
    hourly_max = matched_eq_data.get("hourly_max", 0)
    daily_min = matched_eq_data.get("daily_min", 0)
    daily_max = matched_eq_data.get("daily_max", 0)

    # 1. Parse hours
    hours_match = re.search(r"(\d+)\s*(?:hours?|hrs?|hr)\b", clean_query)
    if hours_match and hourly_min > 0:
        hrs = int(hours_match.group(1))
        if 1 <= hrs <= 48:
            total_min = hrs * hourly_min
            total_max = hrs * hourly_max
            return (
                f"💰 **Estimated Cost for {hrs} Hour{'s' if hrs > 1 else ''} of {matched_eq_data['title']}:**\n"
                f"- **Hourly Rate:** {matched_eq_data['rate_hourly']}\n"
                f"- **Estimated Total:** **₹{total_min:,} - ₹{total_max:,}**\n"
                f"- **Includes:** Certified machine operator and operating diesel fuel (Wet Lease).\n"
                f"- *Note: Minimum booking is typically 2 hours.*"
            )

    # 2. Parse days
    days_match = re.search(r"(\d+)\s*(?:days?|shifts?)\b", clean_query)
    if days_match and daily_min > 0:
        days = int(days_match.group(1))
        if 1 <= days <= 30:
            total_min = days * daily_min
            total_max = days * daily_max
            return (
                f"💰 **Estimated Cost for {days} Day{'s' if days > 1 else ''} ({days * 8} Working Hours) of {matched_eq_data['title']}:**\n"
                f"- **Daily Shift Rate:** {matched_eq_data['rate_daily']}\n"
                f"- **Estimated Total:** **₹{total_min:,} - ₹{total_max:,}**\n"
                f"- **Includes:** Standard 8-hour shift, licensed operator, and diesel fuel.\n"
                f"- *Overtime hours beyond 8 hours are billed at the standard hourly rate.*"
            )

    return None


def extract_context_equipment(conversation: Optional[List[Dict[str, str]]]) -> Optional[str]:
    """
    Scans previous messages in conversation history to infer which equipment
    was being discussed in multi-turn dialogues.
    """
    if not conversation or len(conversation) < 2:
        return None

    # Check the last 4 messages in reverse
    for msg in reversed(conversation[-4:]):
        text = msg.get("content", "").lower()
        for eq_key, eq_data in KNOWLEDGE_BASE["equipment"].items():
            if any(re.search(r"\b" + re.escape(kw) + r"s?\b", text) for kw in eq_data["keywords"]):
                return eq_key
    return None


def build_system_prompt(user_role: str = "guest") -> str:
    """Builds a rich, up-to-date system prompt for OpenAI API when active."""
    fleet_lines = []
    for key, data in KNOWLEDGE_BASE["equipment"].items():
        fleet_lines.append(f"- {data['title']}: Rates {data['rate_hourly']} / {data['rate_daily']}. {data['specs']}")

    prompt = (
        "You are ConstructGo's intelligent, civil-engineering trained AI advisor for heavy construction equipment rentals.\n"
        f"The current user's role is: {user_role.upper()}.\n\n"
        "### ConstructGo Domain Knowledge & Operating Rules:\n"
        "1. Equipment Catalog & Rates:\n"
        + "\n".join(fleet_lines) + "\n\n"
        "2. Strict 50 km Radius Policy: ConstructGo strictly matches vehicles stationed within 50 km of the customer's work location. "
        "Vehicles beyond 50 km are never shown to avoid exorbitant mobilization transport costs and transit delays. "
        "The exact distance in km is displayed on every card before booking.\n\n"
        "3. Admin Document Verification: Every vehicle listed by an owner must have its RC Book, Fitness Certificate, and Commercial Insurance "
        "verified and approved by the Administrator before becoming visible to customers. Newly added vehicles show as 'Pending Document Verification'.\n\n"
        "4. Booking Lifecycle: Browse -> Check Distance (<50km) -> Book Now (Use Current GPS Location) -> Owner Accepts -> Online/Cash Payment -> Live GPS Tracking -> Work Completion.\n\n"
        "5. Kerala Coverage: Active in Kozhikode (Calicut), Payyoli, Vadakara, Koyilandy, Malappuram, Kannur, Kochi/Ernakulam, Thrissur, and all 14 districts.\n\n"
        "6. Inclusions: Standard Wet Lease includes licensed operator and operating fuel.\n\n"
        "7. Tone & Style: Professional, polite, concise, formatted with markdown bold headers and bullet points. "
        "Direct users to the Customer Dashboard for bookings and the Owner Dashboard for fleet & earnings management. "
        "Never ask for bank passwords, OTPs, or debit card CVVs."
    )
    return prompt


def find_best_knowledge_match(
    query: str,
    user_role: str = "guest",
    conversation: Optional[List[Dict[str, str]]] = None,
) -> str:
    """
    Advanced NLP matching engine for ConstructGo questions.
    Provides multi-turn context awareness, task-to-equipment recommendations,
    dynamic cost calculations, regional/radius awareness, and troubleshooting guidance.
    """
    clean = query.lower().strip()

    # -------------------------------------------------------------------------
    # 1. Greetings & Bot Identity
    # -------------------------------------------------------------------------
    if re.search(r"^(hi|hello|hey|namaste|greetings|good morning|good afternoon|good evening)\b", clean):
        role_note = ""
        if user_role == "customer":
            role_note = " As a customer, you can search nearby equipment within 50 km, request bookings, and track machines live."
        elif user_role == "owner":
            role_note = " As an equipment owner, you can list your fleet, view admin document verification status, and track earnings."
        elif user_role == "admin":
            role_note = " As an administrator, you can review uploaded RC documents, approve or reject vehicles, and manage user disputes."

        return (
            f"Hello! Welcome to **ConstructGo**!{role_note}\n\n"
            "I'm your intelligent construction equipment advisor. How can I help you today?\n"
            "• **Equipment & Rates:** JCB 3DX, Excavators (7T-22T), Hydra Cranes, Tippers, Rollers, Concrete Mixers.\n"
            "• **Task Recommendations:** Recommend machinery for basements, pipe trenching, road work, or slab casting.\n"
            "• **Location & 50 km Radius:** Check regional coverage (Kozhikode, Payyoli, Kochi, etc.) and distance rules.\n"
            "• **Owner & Admin Verification:** How to add vehicles, upload RC books, and get admin approval.\n"
            "• **Pricing & Calculations:** Ask me *'How much for 4 hours of JCB?'* for an instant calculation.\n"
            "• **Payment & Booking:** UPI, Bank Transfer, Cash on Site, and step-by-step booking guide."
        )

    if any(k in clean for k in ["who are you", "what can you do", "who created you", "about assistant", "about constructgo"]):
        return (
            "🤖 **About ConstructGo AI Assistant:**\n"
            "I am the dedicated AI advisor for **ConstructGo**, India's trusted platform for heavy construction machinery rentals.\n\n"
            "**My Core Capabilities:**\n"
            "• **Equipment Recommendation:** Matching the right machine (excavators, JCBs, cranes, tippers) to your civil engineering task.\n"
            "• **Accurate Rate Cards & Calculations:** Providing transparent hourly and daily rates, including live cost calculations.\n"
            "• **Location & Distance Guidance:** Explaining the 50 km proximity matching policy across Kerala and Indian cities.\n"
            "• **Owner Onboarding:** Guiding equipment owners on listing machinery, document verification, and earnings.\n"
            "• **Troubleshooting:** Resolving token expiration, GPS issues, and pending verification queries."
        )

    # -------------------------------------------------------------------------
    # 2. Technical & Common Error Troubleshooting
    # -------------------------------------------------------------------------
    if any(k in clean for k in ["token_not_valid", "token not valid", "given token not valid", "token expired"]):
        return KNOWLEDGE_BASE["troubleshooting"]["token_not_valid"]["summary"]

    if any(k in clean for k in [
        "not showing", "not appearing", "cannot see vehicle", "vehicle not found",
        "why vehicle not show", "invisible", "customer cannot see", "same district"
    ]):
        return KNOWLEDGE_BASE["troubleshooting"]["vehicle_not_showing"]["summary"]

    if any(k in clean for k in [
        "document verification", "verification", "pending approval", "admin approval",
        "verify document", "rc book", "why pending", "pending", "approve vehicle", "admin approve"
    ]):
        return KNOWLEDGE_BASE["owner_and_admin_verification"]["admin_document_verification"]["summary"]

    # -------------------------------------------------------------------------
    # 3. Dynamic Cost Calculation (e.g. "how much for 4 hours of JCB", "cost of excavator for 3 days")
    # -------------------------------------------------------------------------
    # Identify target equipment either in query or from previous conversation context
    target_eq_data = None
    for eq_key, eq_data in KNOWLEDGE_BASE["equipment"].items():
        if any(re.search(r"\b" + re.escape(kw) + r"s?\b", clean) for kw in eq_data["keywords"]):
            target_eq_data = eq_data
            break

    if not target_eq_data and conversation:
        context_key = extract_context_equipment(conversation)
        if context_key:
            target_eq_data = KNOWLEDGE_BASE["equipment"].get(context_key)

    if target_eq_data and ("cost" in clean or "rate" in clean or "price" in clean or "how much" in clean or "rent" in clean or "charge" in clean):
        calc_result = calculate_dynamic_cost(clean, target_eq_data)
        if calc_result:
            return calc_result

    # -------------------------------------------------------------------------
    # 4. Civil Engineering Task Recommendations (What machine do I need?)
    # -------------------------------------------------------------------------
    for task_key, task_data in KNOWLEDGE_BASE["task_recommendations"].items():
        if any(kw in clean for kw in task_data["keywords"]):
            return task_data["summary"]

    # -------------------------------------------------------------------------
    # 5. Regional Coverage & 50 km Radius Policy
    # -------------------------------------------------------------------------
    if any(k in clean for k in ["50 km", "radius", "distance limit", "why 50 km", "how far", "distance to vehicle"]):
        return KNOWLEDGE_BASE["regional_and_radius"]["radius_policy_explanation"]["summary"]

    kerala_keywords = KNOWLEDGE_BASE["regional_and_radius"]["kerala_service_coverage"]["keywords"]
    if any(re.search(r"\b" + re.escape(k) + r"\b", clean) for k in kerala_keywords):
        return KNOWLEDGE_BASE["regional_and_radius"]["kerala_service_coverage"]["summary"]

    # -------------------------------------------------------------------------
    # 6. Specific Equipment Inquiries
    # -------------------------------------------------------------------------
    matched_equipment = []
    for eq_key, eq_data in KNOWLEDGE_BASE["equipment"].items():
        score = sum(1 for kw in eq_data["keywords"] if re.search(r"\b" + re.escape(kw) + r"s?\b", clean))
        if score > 0:
            matched_equipment.append((score, eq_data))

    if matched_equipment:
        matched_equipment.sort(key=lambda x: x[0], reverse=True)
        top_eq = matched_equipment[0][1]

        # Check if user also asked for rate or specs specifically
        calc = calculate_dynamic_cost(clean, top_eq)
        calc_extra = f"\n\n{calc}" if calc else ""

        extra_note = ""
        if len(matched_equipment) > 1:
            extra_titles = [m[1]["title"] for m in matched_equipment[1:3]]
            extra_note = f"\n\n*Also related:* {', '.join(extra_titles)}"

        return (
            f"{top_eq['summary']}{calc_extra}\n\n"
            f"💡 *Tip: Check your Customer Dashboard to view available machines within 50 km with live distance calculation.*"
            f"{extra_note}"
        )

    # -------------------------------------------------------------------------
    # 7. Procedural Guides (Booking, Listing, Payment, Safety, Dispute)
    # -------------------------------------------------------------------------
    if any(k in clean for k in ["how to book", "how do i book", "booking step", "booking process", "hire equipment", "reserve machine"]):
        return KNOWLEDGE_BASE["booking_and_payment_guide"]["booking_workflow"]["summary"]

    if any(k in clean for k in ["how to list", "add vehicle", "register as owner", "owner guide", "list fleet", "list machine"]):
        return KNOWLEDGE_BASE["owner_and_admin_verification"]["how_to_list_vehicle"]["summary"]

    if any(k in clean for k in ["how to pay", "payment method", "upi", "gpay", "bank transfer", "cash on site", "billing process", "deposit"]):
        return KNOWLEDGE_BASE["booking_and_payment_guide"]["payment_methods"]["summary"]

    if any(k in clean for k in ["cancellation", "cancel booking", "refund", "safety policy", "operator license", "fuel policy", "wet lease", "dry lease", "breakdown"]):
        return KNOWLEDGE_BASE["booking_and_payment_guide"]["cancellation_and_safety"]["summary"]

    if any(k in clean for k in ["report issue", "file complaint", "dispute", "customer care", "contact admin", "support"]):
        return (
            "🛠️ **ConstructGo Customer Support & Issue Resolution:**\n"
            "- **Report an Issue:** Click **'Report Issue'** on your dashboard or any active booking to file a report.\n"
            "- **Admin Mediation:** Platform administrators actively monitor all reports, equipment breakdowns, and payment disputes.\n"
            "- **Breakdown Resolution:** In the event of a mechanical fault, the owner must provide a replacement machine or issue a prorated refund.\n"
            "- **24/7 AI Assistance:** You can ask me any questions about equipment, rates, or bookings at any time!"
        )

    # -------------------------------------------------------------------------
    # 8. General Equipment Overview / Rate Cards
    # -------------------------------------------------------------------------
    if any(k in clean for k in ["equipment", "machines", "fleet", "all rates", "price list", "catalog", "what is available"]):
        lines = [
            "🚜 **ConstructGo Complete Equipment Rate Card:**\n",
            "1. **JCB & Backhoe Loaders (3DX / 4DX):** ₹1,500 - ₹2,000/hr | ₹11,000 - ₹15,000/day",
            "2. **Hydraulic Excavators (7T - 22T):** ₹2,200 - ₹3,500/hr | ₹16,000 - ₹24,000/day",
            "3. **Hydra & Mobile Cranes (12T - 50T):** ₹2,500 - ₹4,500/hr | ₹18,000 - ₹32,000/day",
            "4. **Tipper Trucks (10T - 25T Payload):** ₹1,200 - ₹1,800/hr | ₹9,000 - ₹14,000/day",
            "5. **Vibratory Soil Compactors & Rollers:** ₹1,500 - ₹2,200/hr | ₹11,000 - ₹16,000/day",
            "6. **Transit Concrete Mixers (6m³ - 7m³):** ₹1,800 - ₹2,500/hr | ₹14,000 - ₹20,000/day",
            "7. **Heavy Duty Tractors & Trolleys:** ₹800 - ₹1,200/hr | ₹6,000 - ₹9,000/day",
            "8. **Hydraulic Rock Breakers:** ₹2,800 - ₹4,200/hr | ₹21,000 - ₹30,000/day\n",
            "📌 *All standard rentals include certified operator and fuel (Wet Lease). Daily rate covers an 8-hour shift.*",
            "📍 *All listings are matched strictly within a 50 km radius of your work location.*"
        ]
        return "\n".join(lines)

    # -------------------------------------------------------------------------
    # 9. Fallback response with structured navigation
    # -------------------------------------------------------------------------
    return (
        f"**ConstructGo Heavy Equipment Rental Assistance:**\n\n"
        f"I can help you with anything related to **'{query}'** across our platform:\n\n"
        "• **Looking to Rent?** Check out JCBs, Excavators, Cranes, and Tippers on your Customer Dashboard.\n"
        "• **Calculate Rental Cost:** Ask *'How much for 4 hours of JCB?'* or *'Cost of excavator for 2 days'*\n"
        "• **One-Click GPS & 50 km Radius:** Tap **'Use My Current Location'** when booking. We match equipment within 50 km and show the exact distance.\n"
        "• **Equipment Owners:** Register as an Owner, upload your RC Book, and wait for prompt Admin approval.\n"
        "• **Payment Methods:** UPI (GPay/PhonePe), Bank Transfer, or Cash on site.\n\n"
        "Feel free to ask a specific question about equipment specs, rental rates, or your site location!"
    )
