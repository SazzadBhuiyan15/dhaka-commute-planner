# Dhaka Commute Planner

A small, polished web app that estimates commute cost and travel time across Dhaka, Bangladesh. Pick where you are going from and to, set the traffic level, and compare bus, metro, CNG auto-rickshaw, ride-share car, ride-share bike and rickshaw side by side.

Built with plain HTML, CSS and JavaScript. No frameworks, no build step and no dependencies.

## Features

- **19 Dhaka areas** to choose from, including Gulshan, Banani, Uttara, Mirpur, Dhanmondi, Motijheel, Mohammadpur, Badda, Jatrabari and Old Dhaka.
- **Distance estimation** using approximate area centre coordinates, the haversine formula for straight line distance, and a road factor of 1.35 to approximate real road distance.
- **Six transport modes**: bus, metro (MRT Line 6), CNG auto-rickshaw, ride-share car, ride-share bike and rickshaw.
- **Traffic level selector** with light, moderate and heavy settings. Each road mode has its own average speed at each level, while metro time stays steady because it runs above the traffic.
- **Realistic availability rules**: metro is only offered when both areas are near the MRT Line 6 corridor, and rickshaw is only offered for short trips up to about 3.5 km by road.
- **Compare modes** as cards and as a side by side table, sorted by lowest cost or fastest time, with cheapest and fastest badges.
- **Monthly cost projection** based on your trips per day and days per month, including monthly travel time for each mode.
- **Favourite trips** saved to `localStorage`, so your regular routes are one click away. Favourites can be loaded, deleted or cleared, and nothing leaves your device.
- **Swap button** to reverse a route instantly.
- **Responsive, accessible UI** with labelled controls, keyboard focus states and a layout that works on phones and desktops.

## How estimates work

1. Each area has approximate centre coordinates.
2. Straight line distance is calculated with the haversine formula.
3. Road distance is straight line distance multiplied by a road factor of 1.35, with a small minimum for very close areas.
4. Fare for each mode follows a base fare plus a per kilometre rate, with a minimum fare and, for metro, a maximum fare.
5. Travel time is road distance divided by the mode average speed at the selected traffic level, plus a waiting and access allowance.
6. Monthly cost is fare multiplied by trips per day and days per month.

> All figures are approximate planning estimates only. Actual fares, routes, availability and travel times vary with traffic, weather, surge pricing, diversions and the exact pickup and drop-off points. Always confirm the fare before you travel.

## Tech stack

- HTML5
- CSS3 (custom properties, grid, flexbox, responsive layout)
- Vanilla JavaScript (ES6, `localStorage`)
- No external libraries, fonts or APIs

## Project structure

```text
dhaka-commute-planner/
|-- index.html   Page structure and content
|-- style.css    Styling and responsive layout
|-- app.js       Area data, fare and time models, rendering, favourites
|-- README.md    This file
|-- LICENSE      MIT license
`-- .gitignore
```

## Setup

No installation is needed.

1. Clone or download this repository.
2. Open `index.html` in any modern web browser.

That is it. The app runs entirely in the browser and works offline once the files are on your device. Favourite trips are stored in your browser local storage for the page origin.

Optional: if you prefer a local server, run one from the project folder, for example:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000` in your browser.

## Usage

1. Choose an origin and a destination. Use the swap button to reverse them.
2. Select a traffic level that matches when you plan to travel.
3. Set trips per day and days per month to match your routine. The default of 2 trips a day on 22 days suits a typical office commute.
4. Sort the modes by lowest cost or fastest time and compare the cards or the table.
5. Save regular routes with **Save as favourite**, then load them again from the favourites section.

## Customising

Area coordinates, fare rates, speeds and waiting allowances all live at the top of `app.js` in the `AREAS` and `MODES` lists. Edit those values to match new areas, updated fares or your own travel experience. Set `metro: true` on an area only if it is genuinely close to an MRT Line 6 station.

## Author

Md Sazzad Hossain Bhuiyan

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
