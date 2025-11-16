# HomeHarvest Web UI

A modern, beautiful web interface for the HomeHarvest property scraping library.

![HomeHarvest Web UI](https://img.shields.io/badge/HomeHarvest-Web%20UI-blue)
![Python](https://img.shields.io/badge/Python-3.9+-green)
![FastAPI](https://img.shields.io/badge/FastAPI-0.104+-green)

## Features

- 🏠 **Search by ZIP Code or State** - Search individual ZIP codes or entire states (Utah supported)
- 🔍 **Multiple Listing Types** - Filter by "For Sale" and/or "Recently Purchased"
- 📊 **Real-time Statistics** - View Average Price, Median Price, and Total Value
- 📈 **Market Comparison** - Compare For Sale vs Recently Purchased when both are selected
- ⏰ **Flexible Time Periods** - Search properties from 7 days to 1 year
- 🎨 **Modern UI** - Beautiful blue and soft white color palette
- 📱 **Responsive Design** - Works seamlessly on mobile and desktop

## Screenshots

*Add screenshots here when available*

## Quick Start

### Prerequisites

- Python 3.9 or higher
- pip package manager

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/homeharvestWebUI.git
cd homeharvestWebUI
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

3. Run the application:
```bash
python main.py
```

4. Open your browser and navigate to:
```
http://localhost:5432
```

## Usage

### Search by ZIP Code

1. Select "ZIP Code" radio button
2. Enter a ZIP code (e.g., 92104)
3. Select listing type(s): "For Sale" and/or "Recently Purchased"
4. Choose a time period (default is 30 days)
5. Click "Search Properties"

### Search by State

1. Select "State" radio button
2. Choose "Utah" from the dropdown
3. Select listing type(s)
4. Choose a time period
5. Click "Search Properties"

**Note:** State searches may take several minutes as they search all ZIP codes sequentially.

## Statistics

The Web UI provides comprehensive statistics:

- **Average Price** - Mean price of all properties
- **Median Price** - Median price of all properties
- **Total Value** - Sum of all property values
- **Property Count** - Number of properties with pricing data

When both "For Sale" and "Recently Purchased" are selected, you'll see a comparison view with:
- Side-by-side statistics for each listing type
- Difference column showing variance between the two types
- Visual indicators (↑/↓) for price differences

## API Endpoints

### POST /api/search

Search for properties by ZIP code or state.

**Request Body:**
```json
{
  "zip_code": "92104",  // Optional if state is provided
  "state": "UT",        // Optional if zip_code is provided
  "listing_types": ["for_sale", "sold"],
  "past_days": 30
}
```

**Response:**
```json
{
  "success": true,
  "message": "Found 150 properties in state UT (For Sale, Sold)",
  "total_count": 150,
  "results": [
    {
      "listing_type": "for_sale",
      "stats": {
        "average_price": 450000.00,
        "median_price": 425000.00,
        "total_value": 67500000.00,
        "count": 150
      },
      "properties": [...]
    }
  ]
}
```

### GET /api/health

Health check endpoint.

**Response:**
```json
{
  "status": "healthy",
  "service": "homeharvest-web-ui"
}
```

## Project Structure

```
.
├── app.py                  # FastAPI application
├── main.py                 # Uvicorn entry point
├── requirements.txt        # Python dependencies
├── utah_zip_codes.py       # Utah ZIP codes list
├── README.md              # This file
└── static/                 # Static files (HTML, CSS, JS)
    ├── index.html
    ├── styles.css
    └── script.js
```

## Deployment

### Development

```bash
python main.py
```

### Production with Uvicorn

```bash
uvicorn app:app --host 0.0.0.0 --port 5432
```

### Production with Gunicorn

```bash
pip install gunicorn
gunicorn app:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:5432
```

## Configuration

The application runs on port **5432** by default. You can change this in `main.py`:

```python
uvicorn.run(
    "app:app",
    host="0.0.0.0",
    port=5432,  # Change this port
    reload=True,
    log_level="info"
)
```

## Supported States

Currently, only **Utah** is supported for state-wide searches. More states can be added by:

1. Creating a new file similar to `utah_zip_codes.py`
2. Adding the state ZIP codes list
3. Updating `app.py` to import and use the new list
4. Adding the state to the dropdown in `static/index.html`

## Color Palette

- **Primary Blue**: `#2563eb`
- **Soft White**: `#f8fafc`
- **Text Dark**: `#1e293b`
- **Text Medium**: `#475569`

## Dependencies

- FastAPI - Web framework
- Uvicorn - ASGI server
- Pandas - Data manipulation
- Pydantic - Data validation
- HomeHarvest - Property scraping library

See `requirements.txt` for complete list.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

Same as HomeHarvest project.

## Acknowledgments

Built with [HomeHarvest](https://github.com/ZacharyHampton/HomeHarvest) - A real estate scraping library.
