# MosselAI Order Agent

FastAPI service that validates and processes incoming orders against a mock ERP — the core layer of an AI-driven order-entry pipeline built at [MosselAI](https://mosselai.com).

**The flow:** unstructured input (customer e-mail / PDF) → LLM extraction step delivers structured JSON → this service validates it (Pydantic models, SKU-mapping via `mappings.json`), checks it against ERP data (`mock_erp_orders.json`) and confirms or rejects the order. Includes a small static frontend for inspection.

## Stack

Python · FastAPI · Pydantic · vanilla JS frontend

## Run

```bash
python -m venv venv && source venv/bin/activate
pip install fastapi uvicorn
uvicorn main:app --reload
```

## Context

Built as the MVP validation layer for automating order intake at SME production companies — the "boring but load-bearing" half of an AI agent: treat the LLM as the unreliable part of the system, validate everything it produces before it touches the ERP.
