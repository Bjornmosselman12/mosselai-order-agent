from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict
from datetime import date
import json
import os
import re
from uuid import uuid4

app = FastAPI(
    title="MosselAI Order Agent - Python Core",
    description="De Validatie en Mock-ERP laag voor de MVP",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 1. Data Modellen (JSON Schema dat Make.com en OpenAI moeten aanleveren)
class OrderItem(BaseModel):
    sku: str
    aantal: int

class OrderProcessRequest(BaseModel):
    klant_id: str
    items: List[OrderItem]
    leverdatum: Optional[date] = None

class SimulatedExtractionRequest(BaseModel):
    raw_text: str

class MappingRequest(BaseModel):
    synonym: str
    sku: str

# Mock Data (Catalogus en Voorraad)
MOCK_CATALOGUS = {
    "BROOD-01": {"prijs": 1.50, "voorraad": 100, "naam": "Vers Brood"},
    "CROIS-05": {"prijs": 0.80, "voorraad": 50, "naam": "Croissant"},
    "SKU-992": {"prijs": 0.50, "voorraad": 200, "naam": "Wit Bolletje"}
}

ERP_FILE = "mock_erp_orders.json"
MAPPINGS_FILE = "mappings.json"

def get_mappings() -> dict:
    if os.path.exists(MAPPINGS_FILE):
        with open(MAPPINGS_FILE, "r") as f:
            try:
                return json.load(f)
            except:
                pass
    return {}

def save_mappings(mappings: dict):
    with open(MAPPINGS_FILE, "w") as f:
        json.dump(mappings, f, indent=4)

def save_to_mock_erp(order_data: dict):
    orders = []
    if os.path.exists(ERP_FILE):
        with open(ERP_FILE, "r") as f:
            try:
                orders = json.load(f)
            except:
                pass
    
    orders.append(order_data)
    with open(ERP_FILE, "w") as f:
        json.dump(orders, f, indent=4)

@app.get("/mappings")
def list_mappings():
    return get_mappings()

@app.post("/mappings")
def add_mapping(req: MappingRequest):
    if req.sku not in MOCK_CATALOGUS:
        raise HTTPException(status_code=400, detail=f"Waarschuwing: SKU '{req.sku}' bestaat niet in de catalogus.")
    mappings = get_mappings()
    mappings[req.synonym.lower()] = req.sku
    save_mappings(mappings)
    return {"status": "success", "msg": f"Mapping toegevoegd: {req.synonym} -> {req.sku}"}

@app.post("/simulate_extraction")
def simulate_extraction(req: SimulatedExtractionRequest):
    """
    Simuleert de OpenAI extractie door simpele regex en de mappings te vergelijken.
    We zoeken naar getallen en synoniemen.
    """
    text = req.raw_text.lower()
    mappings = get_mappings()
    items = []
    
    # Heel simpele en robuuste demo extractie:
    # We lopen over alle mapped synoniemen. Als we het synoniem vinden, kijken we naar een getal in de buurt.
    # We kunnen ook reverse zoeken: zoek elk getal, kijk of er direct erna een synoniem/woord volgt.
    # Voor de demo doen we een basis match. We doen alsof ChatGPT dit perfect retourneert.
    
    # We genereren gestructureerde output alsof we GPT zijn:
    for synonym, sku in mappings.items():
        if synonym in text:
            # simple regex to find number close to synonym
            # looking for pattern like "200 witte bolletjes" or "witte bolletjes 200"
            matches = re.findall(r'(\d+)\s*x?\s*' + re.escape(synonym), text)
            if not matches:
                matches = re.findall(re.escape(synonym) + r'\s*x?\s*(\d+)', text)
            
            if matches:
                 items.append({"sku": sku, "aantal": int(matches[0])})
            else:
                 # fallback, just assume 1 if no number found but synonym mentioned
                 items.append({"sku": sku, "aantal": 1})
    
    response_data = {
        "klant_id": "KLANT-DEMO",
        "items": items,
        "leverdatum": str(date.today())
    }
    return response_data

@app.post("/webhook/process_order")
def process_order(request: OrderProcessRequest):
    total_price = 0.0
    processed_items = []
    
    for item in request.items:
        if item.sku not in MOCK_CATALOGUS:
            raise HTTPException(status_code=400, detail=f"Waarschuwing: SKU '{item.sku}' bestaat niet in het systeem.")
            
        product = MOCK_CATALOGUS[item.sku]
        if item.aantal > product["voorraad"]:
             raise HTTPException(
                 status_code=400, 
                 detail=f"Voorraadfout: Niet genoeg voorraad voor {item.sku}. Aangevraagd: {item.aantal}, Beschikbaar: {product['voorraad']}"
             )
             
        item_total = item.aantal * product["prijs"]
        total_price += item_total
        processed_items.append({
            "sku": item.sku,
            "naam": product["naam"],
            "aantal": item.aantal,
            "stukprijs": product["prijs"],
            "totaalprijs": round(item_total, 2)
        })
        
    if request.items and sum(item.aantal for item in request.items) > 500:
        raise HTTPException(status_code=400, detail="Let op: Bestelling bevat een exceptioneel hoog aantal producten (>500). Handmatige controle vereist.")

    order_id = f"ORD-{str(uuid4())[:8].upper()}"
    
    final_order = {
        "order_id": order_id,
        "klant_id": request.klant_id,
        "leverdatum": str(request.leverdatum) if request.leverdatum else None,
        "items": processed_items,
        "totaal_order_bedrag": round(total_price, 2),
        "status": "Aangemaakt in ERP"
    }
    
    save_to_mock_erp(final_order)
    
    return {
        "status": "success",
        "message": "Order is succesvol gevalideerd en weggeschreven naar de Mock ERP.",
        "order_id": order_id,
        "data": final_order
    }

@app.get("/orders")
def get_orders():
    if os.path.exists(ERP_FILE):
        with open(ERP_FILE, "r") as f:
            try:
                return json.load(f)
            except:
                return []
    return []

@app.get("/roi_metrics")
def get_roi_metrics():
    orders = get_orders()
    total_orders = len(orders)
    # Stel: Elke handmatige order kost gemiddeld 8 minuten
    saved_minutes = total_orders * 8
    saved_hours = round(saved_minutes / 60, 2)
    # Stel: Uurtarief is 35 euro
    saved_euros = round(saved_hours * 35, 2)
    return {
        "verwerkte_orders": total_orders,
        "bespaarde_uren": saved_hours,
        "bespaarde_euros": saved_euros
    }

@app.get("/catalogus")
def get_catalogus():
    return MOCK_CATALOGUS

# Mount frontend
if os.path.exists("frontend"):
    app.mount("/", StaticFiles(directory="frontend", html=True), name="frontend")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
