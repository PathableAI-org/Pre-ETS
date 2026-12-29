// With the local demo server running on port 3031: node --test tests/cvr-staff-demo.test.ts
import assert from "node:assert/strict"
import { buffer } from "node:stream/consumers"
import { test, type TestContext } from "node:test"
import { chromium, type Page } from "playwright"

const origin = "http://127.0.0.1:3031"

function button(page: Page, name: RegExp | string) {
  return page.getByRole("button", { exact: typeof name === "string", name })
}

async function csv(page: Page, text: string) {
  await page.getByLabel("Choose a spreadsheet").setInputFiles({
    buffer: Buffer.from(text),
    mimeType: "text/csv",
    name: "fictional.csv"
  })
}

async function demo(t: TestContext, mode: "empty" | "sample", width: number) {
  const browser = await chromium.launch()
  t.after(async () => {
    await browser.close()
  })
  const page = await browser.newPage({ serviceWorkers: "block", viewport: { height: 900, width } })
  page.setDefaultTimeout(8000)
  await page.route(
    "**/*",
    (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
  )
  await page.goto(`${origin}/_test/cvr-flow/${mode}`)
  await page.getByRole("heading", { name: "Staff sign-in" }).waitFor()
  return page
}

async function signIn(page: Page, name: string, areas: string[]) {
  await page.locator(".flow-login .flow-clock").filter({ hasText: /ET$/ }).waitFor()
  await button(page, new RegExp(`^Sign in as ${name} `)).press("Enter")
  await page.getByRole("heading", { name: "On-site attendance" }).waitFor()
  await page.locator("#flow-title:focus").waitFor()
  assert.deepEqual(await page.getByRole("navigation").getByRole("button").allTextContents(), [...areas, "Roster"])
}

void test("roster follows staff handoffs, skips optional counseling and excludes undone marks", async (t) => {
  const page = await demo(t, "sample", 820)
  await signIn(page, "Renee", ["Arrival", "Departure"])
  const riley = page.getByRole("article", { name: /Riley Park/ })
  await button(page, /^Check in Riley/).press("Enter")
  await riley.locator("summary:focus").waitFor()
  await button(page, "Sign out").click()
  await signIn(page, "Casey", ["Work"])
  await riley.locator("summary").press("Space")
  assert.equal(await riley.getByRole("button", { name: /Undo/ }).count(), 0)
  await button(page, /^Mark at work Riley/).click()
  await button(page, "Roster").click()
  assert.equal(await page.getByRole("article").count(), 6)
  assert.match(await riley.innerText(), /Last recorded: At work/)
  assert.match(await riley.innerText(), /Casey · Job coach/)
  assert.match(await riley.innerText(), /Scheduled counseling: Peer Support/)
  await riley.locator("summary").press("Enter")
  assert.equal(await riley.getByRole("button").count(), 0)
  await button(page, "Sign out").click()
  await signIn(page, "Dana", ["Group"])
  await button(page, /^Mark present Riley/).click()
  await riley.locator("summary").press("Enter")
  await button(page, /^Undo group for Riley/).press("Enter")
  await riley.locator("summary:focus").waitFor()
  await button(page, "Roster").click()
  assert.match(await riley.innerText(), /Last recorded: At work/)
  await riley.locator("summary").press("Space")
  assert.match(await riley.innerText(), /Undone by Dana/)
  await button(page, "Sign out").click()
  await signIn(page, "Sam", ["Arrival", "Departure"])
  await button(page, "Departure").click()
  await button(page, /^Check out Riley/).click()
  await button(page, "Roster").click()
  assert.match(await riley.innerText(), /Last recorded: Checked out/)
  await button(page, "Departure").click()
  await riley.locator("summary").press("Enter")
  await button(page, /^Undo departure for Riley/).press("Enter")
  await riley.locator("summary:focus").waitFor()
  await button(page, "Roster").click()
  assert.match(await riley.innerText(), /Last recorded: At work/)
  await button(page, "Departure").click()
  await button(page, /^Check out Riley/).click()
  await button(page, "Sign out").click()
  await signIn(page, "Alex", ["Group"])
  assert.match(await riley.innerText(), /Already left/)
  await button(page, "Roster").click()
  assert.match(await riley.innerText(), /Sam · Front desk/)
})

void test("an earlier group mark stays distinct and either job coach can correct the latest Work entry", async (t) => {
  const page = await demo(t, "sample", 820)
  await signIn(page, "Casey", ["Work"])
  const morgan = page.getByRole("article", { name: /Morgan Ellis/ })
  await button(page, /^Mark at work Morgan/).click()
  await button(page, "Sign out").click()
  await signIn(page, "Alex", ["Group"])
  assert.match(await morgan.innerText(), /Last recorded: At work/)
  assert.match(await morgan.innerText(), /Group recorded/)
  await morgan.locator("summary").press("Enter")
  await morgan.getByText("Any job coach can undo this entry on the Work tab.").waitFor()
  assert.equal(await morgan.getByRole("button", { name: /Undo/ }).count(), 0)
  await button(page, "Sign out").click()
  await signIn(page, "Jordan", ["Work"])
  await morgan.locator("summary").press("Space")
  await button(page, /^Undo work for Morgan/).press("Enter")
  await button(page, "Roster").click()
  assert.match(await morgan.innerText(), /Last recorded: Present at group counseling/)
  await morgan.locator("summary").press("Enter")
  assert.match(await morgan.innerText(), /Recorded by Casey.*Undone by Jordan/s)
})

void test("empty roster, invalid files, duplicate IDs, namesakes and search recovery on a phone", async (t) => {
  const page = await demo(t, "empty", 320)
  await signIn(page, "Jordan", ["Work"])
  await button(page, "Roster").click()
  assert.equal(await page.getByRole("article").count(), 0)
  await button(page, "Import roster").click()
  await csv(page, "")
  await page.getByText(/This file is empty/).waitFor()
  await csv(page, "Name,ID,Group,Start\nRiley Park,A1,Peer Support,23:50\nRiley Park,a1,Peer Support,09:00")
  await button(page, "Continue to schedule").click()
  assert.ok(await button(page, "Start new demo day").isDisabled())
  await page.getByRole("link", { name: "Edit row 3" }).press("Enter")
  await page.locator("details[open] summary:focus").waitFor()
  await page.getByLabel(/Participant ID.*Row 3/).fill("B2")
  await button(page, "Start new demo day").click()
  assert.equal(await page.getByRole("article").count(), 2)
  assert.equal(await page.getByText("Awaiting front desk check-in").count(), 2)
  assert.doesNotMatch(await page.locator("main").innerText(), /11:59 PM/)
  const search = page.getByRole("searchbox", { name: /name, ID or counseling group/ })
  await search.fill("B2")
  await button(page, "Roster").press("Enter")
  assert.equal(await page.getByRole("article").count(), 2)
  assert.equal(await page.getByText("No check-in recorded").count(), 2)
  await search.fill(" a1 ")
  assert.match(await page.getByRole("article").innerText(), /11:50 PM ET/)
  await search.fill("nonexistent")
  await page.getByText(/No matches/).waitFor()
  await button(page, "Clear search").press("Enter")
  await page.locator("input[type=search]:focus").waitFor()
  await search.fill("peer support")
  assert.equal(await page.getByRole("article").count(), 2)
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await button(page, "Reset demo").press("Enter")
  await page.keyboard.press("Tab")
  assert.ok(await button(page, "Confirm reset").evaluate((el) => el === document.activeElement))
  await page.keyboard.press("Enter")
  await page.getByText(/Empty roster · 0 participants/).waitFor()
})

for (const format of ["CSV", "Excel"]) {
  void test(`${format} template preview, keyboard back, cancel and reload preserve the right day`, async (t) => {
    const page = await demo(t, "sample", 1280)
    await signIn(page, "Sam", ["Arrival", "Departure"])
    await button(page, /^Check in Riley/).click()
    await button(page, "Import roster").click()
    const download = page.waitForEvent("download")
    await button(page, `Download ${format}`).click()
    const file = await download
    await page.getByLabel("Choose a spreadsheet").setInputFiles({
      buffer: await buffer(await file.createReadStream()),
      mimeType: "application/octet-stream",
      name: file.suggestedFilename()
    })
    await button(page, "Continue to schedule").click()
    await page.getByText(/6 ready/).waitFor()
    await page.locator(".sheet-row summary").filter({ hasText: /Morgan Ellis.*Coping Skills/ }).waitFor()
    await button(page, /^Back to columns/).press("Enter")
    await page.locator("#match-Name:focus").waitFor()
    await button(page, "Cancel import").press("Enter")
    await page.locator("#flow-import:focus").waitFor()
    await button(page, "Roster").click()
    assert.match(await page.getByRole("article", { name: /Riley Park/ }).innerText(), /Sam · Front desk/)
    await page.reload()
    await signIn(page, "Renee", ["Arrival", "Departure"])
    await button(page, /^Check in Riley/).waitFor()
  })
}

void test("enforces the import limit and finds the last participant without losing the full roster", async (t) => {
  const page = await demo(t, "empty", 390)
  await signIn(page, "Renee", ["Arrival", "Departure"])
  await button(page, "Import roster").click()
  const names = Array.from({ length: 200 }, (_, i) => `Example ${String(i + 1)}`)
  await csv(page, ["Name", ...names, "Overflow"].join("\n"))
  await button(page, "Continue to schedule").click()
  await page.getByText(/Choose up to 200 participants/).waitFor()
  await csv(page, ["Name", ...names].join("\n"))
  await button(page, "Continue to schedule").click()
  await button(page, "Use fictional demo assignments").click()
  await button(page, "Start new demo day").click()
  await page.getByRole("searchbox").fill("Example 200")
  await button(page, /^Check in Example 200/).click()
  await button(page, "Roster").click()
  assert.equal(await page.getByRole("article").count(), 200)
  assert.match(await page.getByRole("article").last().innerText(), /Last recorded: Checked in/)
  assert.match(await page.locator("main").innerText(), /199 awaiting arrival · 1 checked in · 0 checked out/)
})
