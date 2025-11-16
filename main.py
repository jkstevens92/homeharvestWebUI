"""
Main entry point for HomeHarvest Web UI
Uses uvicorn to run the FastAPI application
"""
import uvicorn

if __name__ == "__main__":
    uvicorn.run(
        "app:app",
        host="0.0.0.0",
        port=5432,
        reload=True,
        log_level="info"
    )


