# Database Notes

## Current Database
- Engine: PostgreSQL
- Default local database: `closetplus`
- Default Docker service: `db`

## Important Rule
- store connection details in environment variables
- do not commit secrets into Git

## Schema Areas

### users
Stores:
- username
- email
- password

### settings
Stores:
- selected language

### closet_items
Stores:
- item metadata
- image path or URL
- price and currency
- season
- purchase date
- wear count

### marketplace_listings
Stores:
- listing metadata
- seller
- condition
- distance
- favorite state

### outfits
Stores:
- outfit identity
- outfit name
- creation date

### outfit_items
Stores:
- outfit to item mapping

### chat_messages
Stores:
- sender
- text
- timestamp

## Initialization
- schema creation happens in `backend/main.py`
- seed data is also currently defined in `backend/main.py`

## Future Improvement
- split schema and data access into modules under `backend/app/`
- add migrations if the schema starts changing frequently
- move credentials into an env file for non-Docker local development
