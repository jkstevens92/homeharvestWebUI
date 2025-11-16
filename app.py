"""
FastAPI application for HomeHarvest web UI
"""
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, List, Literal
import pandas as pd
from homeharvest import scrape_property
import logging
import os
import statistics
from utah_zip_codes import UTAH_ZIP_CODES

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="HomeHarvest Web UI", version="1.0.0")

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files (for serving the HTML/CSS/JS)
static_dir = os.path.join(os.path.dirname(__file__), "static")
if os.path.exists(static_dir):
    app.mount("/static", StaticFiles(directory=static_dir), name="static")
else:
    logger.warning(f"Static directory not found at {static_dir}")


class PropertySearchRequest(BaseModel):
    zip_code: Optional[str] = Field(None, description="ZIP code to search")
    state: Optional[str] = Field(None, description="State to search (currently only Utah supported)")
    listing_types: List[Literal["for_sale", "sold"]] = Field(..., description="Types of listing to search", min_items=1, max_items=2)
    past_days: Optional[int] = Field(30, description="Number of past days to search", ge=1, le=365)


class Stats(BaseModel):
    average_price: Optional[float] = None
    median_price: Optional[float] = None
    total_value: Optional[float] = None
    count: int = 0


class ListingTypeStats(BaseModel):
    listing_type: str
    stats: Stats
    properties: list[dict]


class PropertySearchResponse(BaseModel):
    success: bool
    message: str
    total_count: int
    results: List[ListingTypeStats]


@app.get("/", response_class=HTMLResponse)
async def read_root():
    """Serve the main HTML page"""
    try:
        static_path = os.path.join(os.path.dirname(__file__), "static", "index.html")
        with open(static_path, "r", encoding="utf-8") as f:
            return HTMLResponse(content=f.read())
    except FileNotFoundError:
        return HTMLResponse(
            content="<h1>Error: index.html not found. Please ensure static/index.html exists.</h1>",
            status_code=404
        )


def calculate_stats(properties_df: pd.DataFrame, listing_type: str) -> Stats:
    """Calculate statistics from properties DataFrame"""
    # Get prices - prioritize based on listing type
    prices = []
    for _, row in properties_df.iterrows():
        price = None
        # For sold listings, prioritize sold_price, otherwise list_price
        # For for_sale listings, prioritize list_price
        if listing_type == "sold":
            if pd.notna(row.get('sold_price')):
                price = row['sold_price']
            elif pd.notna(row.get('list_price')):
                price = row['list_price']
        else:  # for_sale
            if pd.notna(row.get('list_price')):
                price = row['list_price']
            elif pd.notna(row.get('sold_price')):
                price = row['sold_price']
        
        if price is not None and price > 0:
            prices.append(float(price))
    
    if not prices:
        return Stats(count=len(properties_df))
    
    return Stats(
        average_price=round(statistics.mean(prices), 2),
        median_price=round(statistics.median(prices), 2),
        total_value=round(sum(prices), 2),
        count=len(prices)
    )


@app.post("/api/search", response_model=PropertySearchResponse)
async def search_properties(request: PropertySearchRequest):
    """
    Search for properties based on ZIP code or state and listing types
    """
    try:
        # Validate that either zip_code or state is provided
        if not request.zip_code and not request.state:
            raise HTTPException(
                status_code=400,
                detail="Either zip_code or state must be provided"
            )
        
        # Validate zip_code format if provided
        if request.zip_code:
            if len(request.zip_code) < 5 or len(request.zip_code) > 10:
                raise HTTPException(
                    status_code=400,
                    detail="ZIP code must be between 5 and 10 characters"
                )
        
        # Determine ZIP codes to search
        zip_codes_to_search = []
        if request.state:
            # Use state ZIP codes
            if request.state.upper() in ["UT", "UTAH"]:
                zip_codes_to_search = UTAH_ZIP_CODES
                logger.info(f"Searching {len(zip_codes_to_search)} Utah ZIP codes")
            else:
                raise HTTPException(
                    status_code=400,
                    detail=f"State '{request.state}' is not yet supported. Currently only Utah is supported."
                )
        else:
            # Use single ZIP code
            zip_codes_to_search = [request.zip_code]
        
        logger.info(f"Searching properties: locations={len(zip_codes_to_search)} ZIP codes, types={request.listing_types}, past_days={request.past_days}")
        
        # Initialize results structure
        results_dict = {lt: {"properties": [], "prices": []} for lt in request.listing_types}
        
        # Search each ZIP code sequentially
        total_searched = 0
        for zip_code in zip_codes_to_search:
            total_searched += 1
            logger.info(f"Searching ZIP code {zip_code} ({total_searched}/{len(zip_codes_to_search)})")
            
            # Search for each listing type
            for listing_type in request.listing_types:
                try:
                    # Call HomeHarvest scrape_property function
                    properties_df = scrape_property(
                        location=zip_code,
                        listing_type=listing_type,
                        past_days=request.past_days,
                        limit=1000  # Limit per ZIP code
                    )
                    
                    if not properties_df.empty:
                        # Extract prices for stats calculation
                        for _, row in properties_df.iterrows():
                            price = None
                            if listing_type == "sold":
                                if pd.notna(row.get('sold_price')):
                                    price = row['sold_price']
                                elif pd.notna(row.get('list_price')):
                                    price = row['list_price']
                            else:  # for_sale
                                if pd.notna(row.get('list_price')):
                                    price = row['list_price']
                                elif pd.notna(row.get('sold_price')):
                                    price = row['sold_price']
                            
                            if price is not None and price > 0:
                                results_dict[listing_type]["prices"].append(float(price))
                        
                        # Convert DataFrame to list of dictionaries and add to results
                        properties_list = properties_df.replace({pd.NA: None, pd.NaT: None}).to_dict('records')
                        results_dict[listing_type]["properties"].extend(properties_list)
                        
                except Exception as e:
                    logger.warning(f"Error searching ZIP {zip_code} for {listing_type}: {str(e)}")
                    continue
        
        # Build final results with aggregated stats
        results = []
        total_count = 0
        
        for listing_type in request.listing_types:
            properties_list = results_dict[listing_type]["properties"]
            prices = results_dict[listing_type]["prices"]
            
            # Calculate aggregated stats
            if prices:
                stats = Stats(
                    average_price=round(statistics.mean(prices), 2),
                    median_price=round(statistics.median(prices), 2),
                    total_value=round(sum(prices), 2),
                    count=len(prices)
                )
            else:
                stats = Stats(count=len(properties_list))
            
            total_count += len(properties_list)
            
            results.append(ListingTypeStats(
                listing_type=listing_type,
                stats=stats,
                properties=properties_list
            ))
            
            logger.info(f"Found {len(properties_list)} total {listing_type} properties")
        
        # Build message
        location_desc = f"state {request.state}" if request.state else f"ZIP code {request.zip_code}"
        if total_count == 0:
            message = f"No properties found for {location_desc}"
        else:
            type_names = [lt.replace('_', ' ').title() for lt in request.listing_types]
            message = f"Found {total_count} properties in {location_desc} ({', '.join(type_names)})"
        
        return PropertySearchResponse(
            success=True,
            message=message,
            total_count=total_count,
            results=results
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error searching properties: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Error searching properties: {str(e)}"
        )


@app.get("/api/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "service": "homeharvest-web-ui"}

