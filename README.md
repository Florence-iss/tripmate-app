

https://github.com/user-attachments/assets/d45f681c-7682-4cf7-be1f-235534e9b8d7

# TripMate: AI travel planner

Tell TripMate where and when you're going, and it plans every day of your trip: places to visit,
local food, entry fees, opening hours, weather and a budget for each day.

**Try it free: [tripmate-app.expo.app](https://tripmate-app.expo.app)**

## 1-minute demo

<a href="readme-assets/tripmate-demo.mp4">
  <img src="readme-assets/tripmate-demo-cover.png" alt="Watch the 1-minute TripMate demo" width="360">
</a>

▶️ [Watch the demo video (1 min)](readme-assets/tripmate-demo.mp4)

## What it does
- Day-by-day plans with real places: the AI suggests each place, then it is checked on Google Places for its
  real name, opening hours and photos
- Entry fees, opening hours and tips for each place, such as dress codes for temples
- A budget for each day and for the whole trip (entry, food and transport) in local money and SGD
- The weather forecast for each day
- Local food to try and a packing list based on the city, month and weather
- A money converter with live exchange rates
- Add your own stops, and save your trips to your account

## Tech stack
- **App (this repo):** React Native with Expo and TypeScript, published as a website on Expo Hosting
- **Backend:** Java 21, Spring Boot, PostgreSQL, hosted on Render
- **AI:** Claude API
- **Data:** Google Places API, weather forecasts, live exchange rates
- **Login:** Supabase Auth

## Run locally
1. `npm install`
2. `npm run web`: opens the app at http://localhost:8081

The app talks to the TripMate backend API. Settings such as the API address come from environment variables
(a local `.env.local` file, which is never committed).
