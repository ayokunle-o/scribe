"""Checks the Android back button logic (backStep in src/lib/platform.ts) in a browser.
Usage: python3 test/back.py <base-url> <samples-dir>"""
import json, sys
from playwright.sync_api import sync_playwright
BASE, SAMPLES = sys.argv[1], sys.argv[2]
KEY = 'AIzaSyD-test-key-0123456789abcdefghijk'
NOTE = {"title": "Back test", "transcription": "x", "organized": "# Back test\n\nText.", "summary": ["a"], "tags": ["t"], "unclear": ""}
def gemini(route, req):
    if '/models?' in req.url: return route.fulfill(status=200, content_type='application/json', body=json.dumps({"models": [{"name": "models/gemini-3.5-flash", "supportedGenerationMethods": ["generateContent"]}]}))
    return route.fulfill(status=200, content_type='application/json', body=json.dumps({"candidates": [{"content": {"parts": [{"text": json.dumps(NOTE)}]}, "finishReason": "STOP"}]}))
back = lambda pg: pg.evaluate('window.__scribeBack()')
def ok(cond, msg): print(('PASS ' if cond else 'FAIL ') + msg); return cond
res = []
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}); ctx.route('https://generativelanguage.googleapis.com/**', gemini)
    pg = ctx.new_page(); pg.goto(BASE)
    pg.click('text=Get started'); pg.wait_for_selector('text=Connect your Gemini key')
    res.append(ok(back(pg) and pg.is_visible('text=Handwriting in.'), 'welcome step 2 -> step 1'))
    res.append(ok(back(pg) is False, 'welcome step 1: leaves the app (minimise)'))
    pg.click('text=Get started'); pg.fill('input[type=password]', KEY); pg.click('text=Check and save key'); pg.wait_for_selector('text=Add the pages to read')
    pg.set_input_files('input[type=file][multiple]', [f'{SAMPLES}/Machine-learning-Notes-5.jpg']); pg.wait_for_selector('text=1 page')
    pg.click('button[aria-label="Page 1: crop or rotate"]'); pg.wait_for_selector('text=Crop and straighten')
    res.append(ok(back(pg) and pg.wait_for_selector('text=Crop and straighten', state='detached') is None, 'crop editor closes, stays on new note'))
    pg.click('button:has-text("Read 1 page")'); pg.wait_for_selector('#tab-note')
    pg.click('button[aria-label="More"]'); pg.wait_for_selector('[role=menu]')
    back(pg); pg.wait_for_timeout(200); res.append(ok(not pg.query_selector('[role=menu]') and pg.is_visible('#tab-note'), 'menu closes, stays on note'))
    pg.click('#tab-pages'); pg.click('button[aria-label="Open page 1"]'); pg.wait_for_selector('.viewer')
    back(pg); pg.wait_for_timeout(200); res.append(ok(not pg.query_selector('.viewer') and pg.is_visible('#tab-note'), 'page viewer closes, stays on note'))
    pg.click('#tab-note'); pg.click('button[aria-label="More"]'); pg.click('text=Edit note'); pg.fill('#note-md', 'changed')
    back(pg); pg.wait_for_selector('text=Leave without saving?'); res.append(ok(True, 'unsaved edits: asks before leaving'))
    back(pg); pg.wait_for_timeout(200); res.append(ok(pg.is_visible('#note-md'), 'back again closes that question, keeps editing'))
    pg.click('button:has-text("Cancel")'); back(pg); pg.wait_for_selector('text=Notes'); res.append(ok(True, 'note -> library'))
    pg.click('button[aria-label="Settings"]'); pg.wait_for_selector('text=Storage and backup')
    back(pg); pg.wait_for_selector('button[aria-label="Settings"]'); res.append(ok(True, 'settings -> library'))
    res.append(ok(back(pg) is False, 'library: leaves the app (minimise)'))
    b.close()
sys.exit(0 if all(res) else 1)
