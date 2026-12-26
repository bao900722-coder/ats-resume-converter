// The page's worked sample: a realistic messy resume exactly as a parser
// receives it, and the real engine's output for it. Computed by the same
// reflowResume() the tool runs — nothing here is hand-written "expected" text.
import { reflowResume } from "./reflow";

export const SAMPLE_NAME = "jordan-avery";

export const SAMPLE_INPUT = `Jordan Avery
Rivertown, OH · (555) 014-2288 · jordan.avery@example.com · linkedin.com/in/jordanavery

PROFESSIONAL SUMMARY
Retail team lead with six years of front-line and scheduling experience. Grew a two-person kiosk into a $1.2M-a-year storefront and kept picker accuracy above 99% while doing it.

work history
Store Team Lead — Hartfield Market, Rivertown, OH · 2021 – 2024
* Ran daily operations for 14 staff: scheduling, freight, opening and closing
*  Took over the online-order counter and cut missed-item refunds by 38% in one quarter
* Trained 9 seasonal hires; two are still on the schedule
Assistant Manager — Kiosk to Door, Dayton, OH · 2018 – 2021
* Built the weekend shift plan that took the kiosk from 2 to 11 staff
* Led the POS migration with zero days of down registers

EDUCATION
A.A., Business Administration — Sinclair Community College, 2018

Technical skills:
POS systems (Square, Toast) · Scheduling (Homebase) · Inventory (Shopify) · Google Workspace · Forklift certified

VOLUNTEER
Rivertown Food Bank — Saturday warehouse crew, 2019 – present

____________________________
Page 1 of 2`;

export const sampleResult = reflowResume(SAMPLE_INPUT);
