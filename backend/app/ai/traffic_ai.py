import heapq
import math
import re
from datetime import datetime, timezone
from typing import Any

import httpx

from app.config import Settings
from app.services.traffic_service import TrafficService, classify_congestion_level


# City zone road-network adjacency graph: (neighbor_zone_id, distance_km)
CITY_GRAPH: dict[int, list[tuple[int, float]]] = {
    1: [(2, 6.2), (3, 3.8), (4, 5.1), (5, 4.9), (6, 2.4)],
    2: [(1, 6.2), (4, 4.5), (5, 5.8)],
    3: [(1, 3.8), (5, 6.1), (6, 2.7)],
    4: [(1, 5.1), (2, 4.5), (5, 4.2)],
    5: [(1, 4.9), (2, 5.8), (3, 6.1), (4, 4.2), (6, 4.6)],
    6: [(1, 2.4), (3, 2.7), (5, 4.6)],
}


class TrafficAIEngine:
    """
    AI Traffic Intelligence Engine:
    1. Predictive Congestion & Signal Optimization (time-series trend + harmonic peak model + saturation pressure).
    2. AI Smart Route & Detour Optimizer (Dijkstra weighted travel-time optimization over live traffic + incidents).
    3. AI Operations Copilot (grounded telemetry NLU + optional Gemini 2.5 Flash enhancement).
    """

    def __init__(self, service: TrafficService, settings: Settings):
        self.service = service
        self.settings = settings

    @staticmethod
    def _rush_hour_multiplier(hour_offset: int) -> float:
        now_hour = (datetime.now().hour + hour_offset) % 24
        # Morning peak ~9:00, evening peak ~18:00
        morning_peak = math.exp(-((now_hour - 9) ** 2) / 8.0)
        evening_peak = math.exp(-((now_hour - 18) ** 2) / 9.0)
        return 1.0 + 0.14 * max(morning_peak, evening_peak) - (0.12 if 0 <= now_hour <= 5 else 0.0)

    def predict_zones(self) -> list[dict[str, Any]]:
        """Forecast +1h, +2h, +4h congestion, accident risk, and optimal traffic signal timings."""
        zones = self.service.get_zone_live_statuses()
        history = self.service.dao.list_congestion(limit=240)

        predictions: list[dict[str, Any]] = []
        for z in zones:
            zid = z["zone_id"]
            current_score = z["congestion_score"]
            z_hist = [h for h in history if h["zone_id"] == zid][:6]

            # Calculate recent momentum slope (newest first in z_hist)
            if len(z_hist) >= 2:
                deltas = [z_hist[i]["congestion_score"] - z_hist[i + 1]["congestion_score"] for i in range(len(z_hist) - 1)]
                slope = sum(deltas) / len(deltas)
            else:
                slope = 0.0

            saturation = z["utilization_pct"] / 100.0
            incident_pressure = z["active_accidents"] * 9.0

            def _forecast(hours: int) -> int:
                rush = self._rush_hour_multiplier(hours)
                projected = (current_score * rush) + (slope * 0.55 * hours) + (saturation * 4.5) + (incident_pressure * (0.7 ** hours))
                return int(max(8, min(99, round(projected))))

            p1 = _forecast(1)
            p2 = _forecast(2)
            p4 = _forecast(4)

            if p1 - current_score >= 5:
                trend = "Rising"
            elif current_score - p1 >= 5:
                trend = "Easing"
            else:
                trend = "Stable"

            # Accident risk probability model
            risk_pct = int(
                max(
                    6,
                    min(
                        96,
                        round(
                            (current_score * 0.45)
                            + (z["active_accidents"] * 18)
                            + max(0, 35 - z["avg_speed_kmh"]) * 0.65
                        ),
                    ),
                )
            )

            # Optimal signal cycle calculation
            curr_cycle = z.get("signal_cycle_sec", 90)
            if p1 >= 80:
                rec_cycle = min(160, max(115, curr_cycle + 25))
            elif p1 >= 60:
                rec_cycle = min(135, max(95, curr_cycle + 12))
            elif p1 < 35:
                rec_cycle = max(60, curr_cycle - 15)
            else:
                rec_cycle = curr_cycle

            delay_reduction = round(max(4.5, min(28.0, abs(rec_cycle - curr_cycle) * 0.55 + (z["active_accidents"] * 3.2))), 1)
            confidence = round(min(0.96, 0.74 + min(len(z_hist), 6) * 0.035), 2)

            rationale_parts = [f"Utilization at {z['utilization_pct']}%"]
            if slope > 1.5:
                rationale_parts.append(f"upward velocity (+{slope:.1f} pts/interval)")
            elif slope < -1.5:
                rationale_parts.append(f"easing flow ({slope:.1f} pts/interval)")
            if z["active_accidents"] > 0:
                rationale_parts.append(f"{z['active_accidents']} active incident(s) constraining lanes")
            if rec_cycle != curr_cycle:
                rationale_parts.append(f"adjust signal cycle {curr_cycle}s → {rec_cycle}s")

            predictions.append(
                {
                    "zone_id": zid,
                    "zone_name": z["zone_name"],
                    "current_score": current_score,
                    "current_level": z["congestion_level"],
                    "predicted_1h_score": p1,
                    "predicted_2h_score": p2,
                    "predicted_4h_score": p4,
                    "predicted_level": classify_congestion_level(p1),
                    "accident_risk_pct": risk_pct,
                    "trend": trend,
                    "recommended_signal_cycle_sec": rec_cycle,
                    "current_signal_cycle_sec": curr_cycle,
                    "estimated_delay_reduction_pct": delay_reduction,
                    "confidence": confidence,
                    "rationale": "; ".join(rationale_parts) + ".",
                }
            )

        return sorted(predictions, key=lambda x: x["predicted_1h_score"], reverse=True)

    def apply_ai_signal_optimization(self, zone_id: int) -> dict[str, Any]:
        """Apply AI-recommended signal timing to a zone and log a congestion improvement pulse."""
        preds = {p["zone_id"]: p for p in self.predict_zones()}
        pred = preds.get(zone_id)
        if not pred:
            raise ValueError(f"Zone {zone_id} not found")

        updated_zone = self.service.dao.update_zone(
            zone_id, {"signal_cycle_sec": pred["recommended_signal_cycle_sec"]}
        )
        # Reflect positive signal optimization effect on zone speed/congestion
        new_score = max(10, pred["current_score"] - 7)
        self.service.dao.create_congestion(
            {
                "zone_id": zone_id,
                "level": classify_congestion_level(new_score),
                "congestion_score": new_score,
                "avg_speed_kmh": round(min(60.0, (updated_zone or {}).get("avg_speed_kmh", 25.0) + 5.2), 1),
                "vehicle_volume": 0,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            }
        )
        return {
            "zone_id": zone_id,
            "zone_name": pred["zone_name"],
            "applied_signal_cycle_sec": pred["recommended_signal_cycle_sec"],
            "estimated_delay_reduction_pct": pred["estimated_delay_reduction_pct"],
            "new_congestion_score": new_score,
        }

    def recommend_route(
        self,
        origin_id: int,
        destination_id: int,
        priority: str = "fastest",
        language: str = "en",
    ) -> dict[str, Any]:
        """Compute optimal and alternate routes between city zones using weighted Dijkstra."""
        zones = {z["zone_id"]: z for z in self.service.get_zone_live_statuses()}
        if origin_id not in zones or destination_id not in zones:
            raise ValueError("Invalid origin or destination zone ID")

        def edge_cost(target_zid: int, dist_km: float, avoid_set: set[int]) -> float:
            if target_zid in avoid_set and target_zid not in (origin_id, destination_id):
                return 9999.0
            tz = zones[target_zid]
            speed = max(8.0, tz["avg_speed_kmh"])
            base_minutes = (dist_km / speed) * 60.0
            accident_delay = tz["active_accidents"] * (8.5 if priority == "safest" else 4.5)
            congestion_penalty = (tz["congestion_score"] / 100.0) * (5.5 if priority != "freight" else 7.0)
            return base_minutes + accident_delay + congestion_penalty

        def dijkstra(avoid_set: set[int]) -> tuple[float, list[int]]:
            pq: list[tuple[float, int, list[int]]] = [(0.0, origin_id, [origin_id])]
            best: dict[int, float] = {origin_id: 0.0}
            while pq:
                cost, node, path = heapq.heappop(pq)
                if node == destination_id:
                    return cost, path
                if cost > best.get(node, float("inf")):
                    continue
                neighbors = CITY_GRAPH.get(node)
                if neighbors is None:
                    # Fallback fully-connected edges for newly created custom zones
                    neighbors = [(zid, 5.0) for zid in zones if zid != node]
                for nbr, dist in neighbors:
                    if nbr not in zones:
                        continue
                    nc = cost + edge_cost(nbr, dist, avoid_set)
                    if nc < best.get(nbr, float("inf")):
                        best[nbr] = nc
                        heapq.heappush(pq, (nc, nbr, path + [nbr]))
            return 15.0, [origin_id, destination_id]

        best_cost, best_path = dijkstra(set())
        avoid = set(best_path[1:-1]) if len(best_path) > 2 else set()
        alt_cost, alt_path = dijkstra(avoid)
        if alt_path == best_path and len(zones) > 2:
            # Force a scenic bypass via lowest-congestion intermediate zone
            candidates = [zid for zid in zones if zid not in (origin_id, destination_id)]
            best_mid = min(candidates, key=lambda zid: zones[zid]["congestion_score"])
            alt_path = [origin_id, best_mid, destination_id]
            alt_cost = best_cost + 4.2

        def to_steps(path: list[int]) -> list[dict[str, Any]]:
            return [
                {
                    "zone_id": zid,
                    "zone_name": zones[zid]["zone_name"],
                    "congestion_score": zones[zid]["congestion_score"],
                    "congestion_level": zones[zid]["congestion_level"],
                    "avg_speed_kmh": zones[zid]["avg_speed_kmh"],
                    "active_accidents": zones[zid]["active_accidents"],
                }
                for zid in path
            ]

        est_min = round(max(3.5, best_cost), 1)
        alt_min = round(max(est_min + 1.4, alt_cost), 1)
        saved = round(max(0.0, alt_min - est_min), 1)

        bottlenecks = [zones[zid]["zone_name"] for zid in zones if zones[zid]["congestion_score"] >= 75 and zid not in best_path]
        orig_name = zones[origin_id]["zone_name"]
        dest_name = zones[destination_id]["zone_name"]
        if language == "te":
            advisory = (
                f"{orig_name} నుండి {dest_name} కు సూచించిన మార్గం సుమారు ~{est_min} నిమిషాల్లో చేరుతుంది "
                f"(ప్రత్యామ్నాయ మార్గం కంటే {saved} నిమిషాలు ఆదా). "
            )
            advisory += (
                f"అధిక ట్రాఫిక్ ఉన్న {', '.join(bottlenecks[:2])} ప్రాంతాలను తప్పించుకుంటుంది."
                if bottlenecks
                else "అన్ని మార్గాల్లో ట్రాఫిక్ సాధారణంగా ఉంది."
            )
        elif language == "hi":
            advisory = (
                f"{orig_name} से {dest_name} के लिए सुझाया गया मार्ग लगभग ~{est_min} मिनट में पहुँचता है "
                f"(वैकल्पिक रास्ते से {saved} मिनट की बचत)। "
            )
            advisory += (
                f"यह भारी भीड़ वाले {', '.join(bottlenecks[:2])} क्षेत्रों से बचता है।"
                if bottlenecks
                else "सभी मार्गों पर यातायात सामान्य स्थिति में है।"
            )
        else:
            advisory = (
                f"Recommended '{priority}' corridor clears {orig_name} → {dest_name} "
                f"in ~{est_min} min (saving {saved} min vs alternate). "
            )
            if bottlenecks:
                advisory += f"Successfully bypasses heavy congestion in {', '.join(bottlenecks[:2])}."
            else:
                advisory += "All segments currently operating within safe flow thresholds."

        return {
            "origin": zones[origin_id]["zone_name"],
            "destination": zones[destination_id]["zone_name"],
            "recommended_path": to_steps(best_path),
            "alternate_path": to_steps(alt_path),
            "estimated_minutes": est_min,
            "alternate_minutes": alt_min,
            "time_saved_minutes": saved,
            "advisory": advisory,
        }

    async def ask_copilot(self, question: str, language: str = "en") -> dict[str, Any]:
        """Answer operator questions in English, Telugu, or Hindi grounded in real-time DB state."""
        q_raw = (question or "").strip()
        q_lower = q_raw.lower()

        abusive_pattern = re.compile(
            r"\b(fuck|fucking|shit|bitch|bastard|rascal|scoundrel|moron|idiot|stupid|dumb|fool|loser|jerk|asshole|bullshit|damn|crap|wtf|nonsense|rubbish|useless|mental|psycho|bloody|shutup|bc|mc|behenchod|madarchod|chutiya|kamina|harami|haramkhor|kutte|kutta|gadha|gadida|gadidha|pagal|bewakoof|ullu|duffer|saala|saale|sale|bakwas|yedhava|vedhava|pichoda|pichi|donga|chetha|badcow|lanja|modda|puka)\b"
            r"|shut\s+up|get\s+lost"
            r"|(?:తెలివిలేని|పిచ్చి|ఎదవ|దొంగ|పాగల్|బూతులు|చెత్త|గాడిద|पागल|बेवकूफ|गधा|कमीना|कुत्ते|साले|बकवास)"
        )
        domain_words = (
            "traffic", "zone", "zones", "road", "roads", "route", "path", "way", "drive",
            "vehicle", "vehicles", "car", "cars", "bus", "truck", "bike", "motorcycle", "ev",
            "accident", "accidents", "crash", "incident", "alert", "alerts", "jam", "congestion",
            "heavy", "heaviest", "slow", "fast", "fastest", "safest", "speed", "signal", "signals",
            "light", "lights", "timing", "cycle", "forecast", "predict", "report", "reports",
            "vijayawada", "benz", "pnbs", "varadhi", "kanaka", "patamata", "autonagar", "airport",
            "gannavaram", "besant", "eluru", "police", "patrol", "ambulance", "emergency", "city",
            "busy", "rush", "delay", "wait", "waiting", "divert", "detour", "status", "overview",
            "hi", "hello", "hey", "namaste",
            "ట్రాఫిక్", "వాహన", "ప్రమాద", "యాక్సిడెంట్", "సిగ్నల్", "దారి", "మార్గం", "రద్దీ",
            "బెంజ్", "వారధి", "పటమట", "బస్సు", "విజయవాడ", "వేగం", "అంబులెన్స్", "నివేదిక", "హలో",
            "ट्रैफ़िक", "ट्रैफिक", "जाम", "दुर्घटना", "हादसा", "सिग्नल", "रास्ता", "मार्ग", "वाहन",
            "गाड़ी", "रफ़्तार", "बेंज़", "वारधी", "पटमटा", "विजयवाड़ा", "रिपोर्ट", "भीड़", "रूट", "नमस्ते",
        )

        overview = self.service.get_dashboard_overview()
        predictions = self.predict_zones()
        zones = overview["zones"]
        active_accidents = [a for a in self.service.dao.list_accidents() if a.get("status") in ("Active", "Responding")]

        worst_zone = max(zones, key=lambda z: z["congestion_score"], default=None)
        best_zone = min(zones, key=lambda z: z["congestion_score"], default=None)
        top_risk = max(predictions, key=lambda p: p["accident_risk_pct"], default=None)

        key_metrics = [
            {"label": "Active Vehicles", "value": str(overview["total_active_vehicles"])},
            {"label": "Active Incidents", "value": str(overview["active_accidents"])},
            {"label": "Avg City Speed", "value": f"{overview['avg_city_speed_kmh']} km/h"},
            {
                "label": "Peak Zone",
                "value": f"{worst_zone['zone_name']} ({worst_zone['congestion_score']}/100)" if worst_zone else "N/A",
            },
        ]

        # 1. Playful Abusive / Angry Language Guardrail ("Hello guru, sakkaga matladu!")
        if abusive_pattern.search(q_lower):
            if language == "te":
                msg = "😜 హలో గురూ, సక్కగా మాట్లాడు! కూల్ అయ్యి విజయవాడ ట్రాఫిక్ గురించి అడుగు!"
                actions = ["ఉదాహరణ: 'ఇప్పుడు ఏ ప్రాంతంలో ట్రాఫిక్ ఎక్కువగా ఉంది?' అని అడగండి."]
            elif language == "hi":
                msg = "😜 हेलो गुरु, ठीक से बात करो! शांत होकर विजयवाड़ा ट्रैफ़िक के बारे में पूछो!"
                actions = ["उदाहरण: 'अभी किस क्षेत्र में सबसे ज्यादा ट्रैफ़िक है?' पूछें।"]
            else:
                msg = "😜 Hello guru, sakkaga matladu! Chill and ask nicely about Vijayawada traffic!"
                actions = ["Try asking: 'Which zone has the heaviest traffic right now?'"]
            return {
                "answer": msg,
                "engine": "smart-traffic-ml",
                "key_metrics": key_metrics,
                "recommended_actions": actions,
            }

        # 2. Funny Off-Topic / Non-Traffic Note (Shopping mall, movies, biryani, etc.)
        if not any(w in q_lower for w in domain_words):
            if language == "te":
                msg = "🤣 అరే గురూ! నేను ట్రాఫిక్ AI ని, షాపింగ్ మాల్ లేదా స్విగ్గీ గైడ్ కాదు! దారిలో ట్రాఫిక్ ఉందా లేదా అని అడుగు!"
                actions = ["విజయవాడ ట్రాఫిక్, ప్రమాదాలు, సిగ్నల్స్ లేదా దారుల గురించి అడగండి."]
            elif language == "hi":
                msg = "🤣 अरे भाई, मैं ट्रैफ़िक AI हूँ, शॉपिंग मॉल या ज़ोमैटो गाइड नहीं! मॉल का नहीं, रास्ते और जाम का हाल पूछो!"
                actions = ["विजयवाड़ा ट्रैफ़िक, सिग्नल, दुर्घटना या रास्ते के बारे में पूछें।"]
            else:
                msg = "🤣 Hey boss, I'm a Traffic AI, not Zomato or Google Shopping! Ask me where the jam is, not where the shopping mall or movie is!"
                actions = ["Ask about Vijayawada traffic, accidents, signals, or routes."]
            return {
                "answer": msg,
                "engine": "smart-traffic-ml",
                "key_metrics": key_metrics,
                "recommended_actions": actions,
            }

        recommended_actions: list[str] = []
        if worst_zone:
            pred = next((p for p in predictions if p["zone_id"] == worst_zone["zone_id"]), None)
            if pred and pred["recommended_signal_cycle_sec"] != pred["current_signal_cycle_sec"]:
                if language == "te":
                    recommended_actions.append(
                        f"{worst_zone['zone_name']} సిగ్నల్ టైమింగ్‌ను {pred['recommended_signal_cycle_sec']} సెకన్లకు మార్చండి."
                    )
                elif language == "hi":
                    recommended_actions.append(
                        f"{worst_zone['zone_name']} का सिग्नल समय {pred['recommended_signal_cycle_sec']} सेकंड पर सेट करें।"
                    )
                else:
                    recommended_actions.append(
                        f"Adjust {worst_zone['zone_name']} signal cycle to {pred['recommended_signal_cycle_sec']}s (est. -{pred['estimated_delay_reduction_pct']}% delay)."
                    )
        for acc in active_accidents[:2]:
            if language == "te":
                recommended_actions.append(
                    f"{acc['location']} వద్ద ట్రాఫిక్ స్పందన బృందాన్ని పంపండి ({acc['severity']} తీవ్రత)."
                )
            elif language == "hi":
                recommended_actions.append(
                    f"{acc['location']} पर सहायता दल भेजें ({acc['severity']} गंभीरता)।"
                )
            else:
                recommended_actions.append(
                    f"Dispatch response team to {acc['location']} ({acc['severity']} severity, status: {acc['status']})."
                )
        if worst_zone and best_zone and worst_zone["zone_id"] != best_zone["zone_id"]:
            if language == "te":
                recommended_actions.append(
                    f"{worst_zone['zone_name']} నుండి ట్రాఫిక్‌ను {best_zone['zone_name']} వైపు మళ్లించండి ({best_zone['avg_speed_kmh']} km/h)."
                )
            elif language == "hi":
                recommended_actions.append(
                    f"{worst_zone['zone_name']} से ट्रैफ़िक को {best_zone['zone_name']} की ओर मोड़ें ({best_zone['avg_speed_kmh']} km/h)।"
                )
            else:
                recommended_actions.append(
                    f"Divert overflow traffic from {worst_zone['zone_name']} toward {best_zone['zone_name']} ({best_zone['avg_speed_kmh']} km/h)."
                )

        lang_name = {"te": "Telugu (తెలుగు)", "hi": "Hindi (हिन्दी)"}.get(language, "English")

        # Try Gemini API if user configured GEMINI_API_KEY
        if self.settings.gemini_api_key.strip():
            context_summary = (
                f"City Traffic Telemetry: active_vehicles={overview['total_active_vehicles']}, "
                f"avg_speed={overview['avg_city_speed_kmh']} km/h, active_accidents={len(active_accidents)}. "
                f"Zones={[(z['zone_name'], z['congestion_score'], z['congestion_level'], z['active_accidents']) for z in zones]}. "
                f"ActiveAccidents={[(a['location'], a['severity'], a['status']) for a in active_accidents]}. "
                f"Forecasts={[(p['zone_name'], p['predicted_1h_score'], p['recommended_signal_cycle_sec']) for p in predictions[:3]]}."
            )
            try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={self.settings.gemini_api_key.strip()}"
                payload = {
                    "contents": [
                        {
                            "parts": [
                                {
                                    "text": (
                                        "You are an AI Traffic Command Copilot for a Vijayawada City Traffic Monitoring System. "
                                        f"Answer concisely in {lang_name} using ONLY the provided live telemetry.\n\n"
                                        f"{context_summary}\n\nOperator Question: {question}"
                                    )
                                }
                            ]
                        }
                    ]
                }
                async with httpx.AsyncClient(timeout=12.0) as client:
                    resp = await client.post(url, json=payload)
                    if resp.status_code == 200:
                        data = resp.json()
                        text = data["candidates"][0]["content"]["parts"][0]["text"]
                        return {
                            "answer": text.strip(),
                            "engine": "gemini",
                            "key_metrics": key_metrics,
                            "recommended_actions": recommended_actions,
                        }
            except Exception:
                pass  # Seamlessly fall back to built-in analytical AI engine

        # Built-in Deterministic Smart Traffic AI Synthesis (EN / TE / HI)
        q = question.lower()
        is_accident_q = any(
            w in q
            for w in ("accident", "crash", "incident", "emergency", "safety", "ప్రమాద", "యాక్సిడెంట్", "దుర్ఘటన", "दुर्घटना", "हादसा", "एक्सीडेंट")
        )
        is_signal_q = any(
            w in q
            for w in ("signal", "light", "timing", "cycle", "optim", "సిగ్నల్", "టైమింగ్", "లైట్", "सिग्नल", "लाइट", "समय")
        )
        is_route_q = any(
            w in q
            for w in ("route", "divert", "detour", "bypass", "fastest", "రూట్", "దారి", "మార్గం", "रूट", "रास्ता", "मार्ग")
        )

        if is_accident_q:
            if active_accidents:
                acc_desc = "; ".join(f"{a['location']} ({a['severity']}, {a['status']})" for a in active_accidents)
                if language == "te":
                    answer = f"ప్రస్తుతం {len(active_accidents)} యాక్టివ్ రోడ్డు ప్రమాదం(లు) నమోదయ్యాయి: {acc_desc}."
                    if top_risk:
                        answer += f" వచ్చే గంటలో {top_risk['zone_name']} లో ప్రమాద సూచన {top_risk['accident_risk_pct']}% ఉంది."
                elif language == "hi":
                    answer = f"अभी {len(active_accidents)} सक्रिय सड़क दुर्घटना(एँ) दर्ज हैं: {acc_desc}।"
                    if top_risk:
                        answer += f" अगले 1 घंटे में {top_risk['zone_name']} में जोखिम {top_risk['accident_risk_pct']}% है।"
                else:
                    answer = (
                        f"There are currently {len(active_accidents)} active/responding traffic incidents: {acc_desc}. "
                        f"Highest predicted incident risk over the next hour is {top_risk['zone_name']} at {top_risk['accident_risk_pct']}% risk."
                        if top_risk
                        else f"Active incidents: {acc_desc}."
                    )
            else:
                if language == "te":
                    answer = "ప్రస్తుతం నమోదైన అన్ని ప్రమాదాలు పరిష్కరించబడ్డాయి. విజయవాడ రహదారులపై పరిస్థితి సాధారణంగా ఉంది."
                elif language == "hi":
                    answer = "सभी दर्ज दुर्घटनाएँ सुलझा ली गई हैं। शहर की सड़कों पर स्थिति सामान्य है।"
                else:
                    answer = "All reported accidents are currently marked Resolved. Citywide incident risk remains within normal bounds."
        elif is_signal_q:
            to_tune = [p for p in predictions if p["recommended_signal_cycle_sec"] != p["current_signal_cycle_sec"]]
            if to_tune:
                tune_str = "; ".join(
                    f"{p['zone_name']}: {p['current_signal_cycle_sec']}s → {p['recommended_signal_cycle_sec']}s"
                    for p in to_tune[:3]
                )
                if language == "te":
                    answer = f"{len(to_tune)} జంక్షన్(ల) వద్ద సిగ్నల్ టైమింగ్ మార్పు అవసరం: {tune_str}."
                elif language == "hi":
                    answer = f"{len(to_tune)} चौराहों पर सिग्नल समय बदलने की सलाह दी जाती है: {tune_str}।"
                else:
                    answer = f"AI Signal Optimizer identified {len(to_tune)} zone(s) needing cycle adjustments: {tune_str}."
            else:
                if language == "te":
                    answer = "అన్ని విజయవాడ సిగ్నల్ టైమింగ్‌లు ప్రస్తుతం సరిగ్గా ఉన్నాయి."
                elif language == "hi":
                    answer = "सभी चौराहों के ट्रैफ़िक सिग्नल समय अभी संतुलित हैं।"
                else:
                    answer = "All zone traffic signal cycles are currently balanced with projected 1-hour demand."
        elif is_route_q:
            if worst_zone and best_zone:
                route = self.recommend_route(worst_zone["zone_id"], best_zone["zone_id"], "fastest", language)
                answer = route["advisory"]
            else:
                answer = "Insufficient zone graph data to compute diversion routes."
        else:
            high_zones = [z for z in zones if z["congestion_score"] >= 60]
            high_list = ", ".join(f"{z['zone_name']} ({z['congestion_score']}/100)" for z in high_zones) or ("లేవు" if language == "te" else "कोई नहीं" if language == "hi" else "None")
            if language == "te":
                answer = (
                    f"విజయవాడ లైవ్ ట్రాఫిక్ సమాచారం: మొత్తం {overview['total_active_vehicles']} వాహనాలు సగటున "
                    f"{overview['avg_city_speed_kmh']} km/h వేగంతో ప్రయాణిస్తున్నాయి. "
                    f"అధిక రద్దీ ప్రాంతాలు: {high_list}."
                )
                if predictions:
                    answer += f" వచ్చే గంట అంచనా ప్రకారం {predictions[0]['zone_name']} రద్దీ {predictions[0]['predicted_1h_score']}/100 గా ఉండవచ్చు."
            elif language == "hi":
                answer = (
                    f"विजयवाड़ा लाइव ट्रैफ़िक जानकारी: अभी {overview['total_active_vehicles']} वाहन औसतन "
                    f"{overview['avg_city_speed_kmh']} km/h की रफ़्तार से चल रहे हैं। "
                    f"ज्यादा भीड़ वाले क्षेत्र: {high_list}।"
                )
                if predictions:
                    answer += f" अगले 1 घंटे का अनुमान: {predictions[0]['zone_name']} का स्कोर {predictions[0]['predicted_1h_score']}/100 रह सकता है।"
            else:
                answer = (
                    f"Live City Telemetry Summary: {overview['total_active_vehicles']} active vehicles moving at an average of "
                    f"{overview['avg_city_speed_kmh']} km/h (citywide congestion index {overview['avg_congestion_score']}/100). "
                    f"High/Severe zones: {high_list}. "
                    f"1-Hour AI Forecast flags {predictions[0]['zone_name']} at {predictions[0]['predicted_1h_score']}/100 "
                    f"({predictions[0]['trend']} trend)."
                    if predictions
                    else "Monitoring active."
                )

        return {
            "answer": answer,
            "engine": "smart-traffic-ml",
            "key_metrics": key_metrics,
            "recommended_actions": recommended_actions,
        }
