#!/usr/bin/env python3
"""
Scrape Indonesia power plant data from OpenStreetMap via Overpass API.
Outputs power_plants.json with name, fuel source, output, operator, and coordinates.
"""

import json
import requests
import sys
import time

OVERPASS_URL = "https://overpass-api.de/api/interpreter"

# Query for all power plants (nodes, ways, relations) in Indonesia
OVERPASS_QUERY = """
[out:json][timeout:120];
area["ISO3166-1"="ID"]->.indonesia;
(
  node["power"="plant"](area.indonesia);
  way["power"="plant"](area.indonesia);
  relation["power"="plant"](area.indonesia);
);
out center tags;
"""

FUEL_TYPE_COLORS = {
    "coal": "#e74c3c",
    "gas": "#f39c12",
    "hydro": "#3498db",
    "geothermal": "#27ae60",
    "solar": "#f1c40f",
    "wind": "#1abc9c",
    "diesel": "#e67e22",
    "oil": "#d35400",
    "biomass": "#8e44ad",
    "biogas": "#9b59b6",
    "waste": "#7f8c8d",
    "waste_heat": "#95a5a6",
    "nuclear": "#c0392b",
}

def get_fuel_type(tags):
    """Extract the primary fuel/source type from OSM tags."""
    source = tags.get("plant:source", tags.get("generator:source", ""))
    if not source:
        source = tags.get("fuel", tags.get("plant:type", ""))
    if not source:
        # Try to infer from name
        name = tags.get("name", "").upper()
        if "PLTU" in name:
            return "coal"
        elif "PLTG" in name or "PLTGU" in name or "PLTMG" in name:
            return "gas"
        elif "PLTA" in name or "PLTMH" in name:
            return "hydro"
        elif "PLTP" in name:
            return "geothermal"
        elif "PLTS" in name and "PLTSa" not in name:
            return "solar"
        elif "PLTB" in name and "PLTBg" not in name:
            return "wind"
        elif "PLTD" in name or "PLTDG" in name:
            return "diesel"
        elif "PLTSa" in name:
            return "waste"
        elif "PLTBg" in name:
            return "biogas"
        return "unknown"
    
    # Normalize: take first source if multiple
    source = source.split(";")[0].strip().lower()
    return source


def parse_output_mw(tags):
    """Parse plant:output:electricity or generator:output:electricity to MW."""
    output_str = tags.get("plant:output:electricity", 
                          tags.get("generator:output:electricity", ""))
    if not output_str:
        return None
    
    output_str = output_str.strip().upper()
    try:
        if "GW" in output_str:
            return float(output_str.replace("GW", "").strip()) * 1000
        elif "MW" in output_str:
            return float(output_str.replace("MW", "").strip())
        elif "KW" in output_str:
            return float(output_str.replace("KW", "").strip()) / 1000
        elif "W" in output_str:
            return float(output_str.replace("W", "").strip()) / 1_000_000
        else:
            return float(output_str) / 1_000_000  # assume watts
    except (ValueError, TypeError):
        return None


def fetch_power_plants():
    """Fetch power plants from Overpass API."""
    print("Querying Overpass API for Indonesia power plants...")
    
    try:
        response = requests.post(OVERPASS_URL, data={"data": OVERPASS_QUERY}, timeout=180)
        response.raise_for_status()
    except requests.exceptions.RequestException as e:
        print(f"Error querying Overpass API: {e}")
        sys.exit(1)
    
    data = response.json()
    elements = data.get("elements", [])
    print(f"Found {len(elements)} power plant elements from OSM")
    
    plants = []
    for elem in elements:
        tags = elem.get("tags", {})
        
        # Get coordinates
        if elem["type"] == "node":
            lat = elem.get("lat")
            lng = elem.get("lon")
        else:
            center = elem.get("center", {})
            lat = center.get("lat")
            lng = center.get("lon")
        
        if lat is None or lng is None:
            continue
        
        name = tags.get("name", tags.get("name:en", "Unnamed Plant"))
        fuel = get_fuel_type(tags)
        output_mw = parse_output_mw(tags)
        operator = tags.get("operator", tags.get("owner", ""))
        osm_id = elem.get("id", "")
        osm_type = elem.get("type", "")
        wikidata = tags.get("wikidata", "")
        
        plant = {
            "name": name,
            "lat": lat,
            "lng": lng,
            "fuel": fuel,
            "output_mw": output_mw,
            "operator": operator,
            "osm_id": osm_id,
            "osm_type": osm_type,
            "wikidata": wikidata,
        }
        plants.append(plant)
    
    return plants


def main():
    plants = fetch_power_plants()
    
    # Sort by output MW (descending), None values last
    plants.sort(key=lambda p: (p["output_mw"] is None, -(p["output_mw"] or 0)))
    
    # Summary stats
    fuel_counts = {}
    fuel_mw = {}
    for p in plants:
        fuel = p["fuel"]
        fuel_counts[fuel] = fuel_counts.get(fuel, 0) + 1
        if p["output_mw"]:
            fuel_mw[fuel] = fuel_mw.get(fuel, 0) + p["output_mw"]
    
    total_mw = sum(p["output_mw"] for p in plants if p["output_mw"])
    
    print(f"\n{'='*60}")
    print(f"Total plants with coordinates: {len(plants)}")
    print(f"Total capacity: {total_mw:,.0f} MW")
    print(f"\nBreakdown by fuel type:")
    print(f"{'Type':<15} {'Count':>6} {'Capacity (MW)':>15}")
    print(f"{'-'*15} {'-'*6} {'-'*15}")
    for fuel in sorted(fuel_counts.keys(), key=lambda f: fuel_mw.get(f, 0), reverse=True):
        print(f"{fuel:<15} {fuel_counts[fuel]:>6} {fuel_mw.get(fuel, 0):>15,.0f}")
    print(f"{'='*60}")
    
    # Build output JSON with metadata
    output = {
        "metadata": {
            "source": "OpenStreetMap via Overpass API",
            "country": "Indonesia",
            "total_plants": len(plants),
            "total_mw": round(total_mw, 1),
            "fuel_colors": FUEL_TYPE_COLORS,
            "scraped_at": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()),
        },
        "plants": plants,
    }
    
    output_path = "power_plants.json"
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)
    
    print(f"\nData saved to {output_path}")


if __name__ == "__main__":
    main()
