import test from "node:test";
import assert from "node:assert/strict";
import { checkResume } from "../lib/ats/check.ts";

const sample = "Jordan Avery\njordan@example.com | 555-014-2288\nExperience\nTeam Lead, 2021 – 2024\nEducation\nCollege, 2018\nSkills\nProject management, Excel";
const find = (checks, title) => checks.find(c => c.title === title);

test("returns twelve explainable checks without claiming to infer pasted layout", () => {
  const checks = checkResume(sample, {kind:"paste"});
  assert.equal(checks.length, 12);
  assert.equal(find(checks, "Single-column layout").state, "manual");
  assert.equal(find(checks, "Standard section headings").state, "pass");
  assert.equal(find(checks, "Job keywords").state, "manual");
});

test("flags structural evidence and missing keywords", () => {
  const checks = checkResume(sample, {kind:"docx",structureInspected:true,tables:true,graphics:true,headersFooters:true,fonts:["Arial"]}, "Excel, SQL");
  for (const title of ["Single-column layout","Headers and footers","Graphics and text boxes","Job keywords"])
    assert.equal(find(checks,title).state,"review");
  assert.equal(find(checks,"Fonts and characters").state,"pass");
  assert.match(find(checks,"Job keywords").detail,/SQL/);
});

test("does not infer clean structure when DOCX inspection failed", () => {
  assert.equal(find(checkResume(sample,{kind:"docx"}),"Single-column layout").state,"manual");
});

test("matches whole keywords and detects corrupt text", () => {
  const checks = checkResume("MySQL \uFFFD", {kind:"text"}, "SQL, MySQL");
  assert.match(find(checks,"Job keywords").detail,/not found: SQL/);
  assert.equal(find(checks,"Readable text").state,"review");
});

test("does not mark consistent month-year dates as mixed styles", () => {
  const checks = checkResume("Experience\nJanuary 2024\nMarch 2021\nSkills\nExcel", {kind:"paste"});
  assert.equal(find(checks,"Dates and consistency").state,"pass");
});
