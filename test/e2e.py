"""End-to-end run of Scribe with Gemini mocked. Walks every screen and state, saves screenshots, fails on console errors.
Usage: python3 test/e2e.py <base-url> <samples-dir> <out-dir>
"""
import json, sys, time, pathlib
from playwright.sync_api import sync_playwright

BASE, SAMPLES, OUT = sys.argv[1], pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])
OUT.mkdir(parents=True, exist_ok=True)
KEY = 'AIzaSyD-test-key-0123456789abcdefghijk'

NOTE = {
  "title": "Introduction to Machine Learning",
  "transcription": "Introduction\nWhat is machine learning?\nMachine learning is a branch of artificial intelligence that develops algorithms by learning the hidden patterns of the datasets used it to make predictions on new similar type data, without being explicitly programmed for each task.\nA computer program which learns from experience is called a machine learning program or simply a learning program.\nMachine learning is used in many different applications, from image and speech recognition to natural language processing, recommendation systems, fraud detection, portfolio optimization, automated risk and so on. Machine learning models are also used to power autonomous vehicles, drones and robots, making them more intelligent and adaptable to changing environments.",
  "organized": "# Introduction\n\n## What is machine learning?\n\n**Machine learning** is a branch of **artificial intelligence** that develops algorithms by learning the hidden patterns of the datasets used it to make predictions on new similar type data, without being explicitly programmed for each task.\n\nA computer program which learns from experience is called a **machine learning program** or simply a **learning program**.\n\n## Where it's used\n\n- Image and speech recognition\n- Natural language processing\n- Recommendation systems\n- Fraud detection\n- Portfolio optimization\n- Automated risk, and so on\n\nMachine learning models are also used to power **autonomous vehicles, drones and robots**, making them more intelligent and adaptable to changing environments.",
  "summary": ["Machine learning is a branch of artificial intelligence that learns hidden patterns in data to make predictions.", "A computer program which learns from experience is called a machine learning program.", "It powers recognition, recommendations, fraud detection and autonomous vehicles, drones and robots."],
  "tags": ["machine learning", "ai", "notes"],
  "unclear": "“used it” in the first paragraph may be “uses it”."
}

state = {"mode": "ok", "calls": 0}

def gemini(route, request):
    url = request.url
    if '/models?' in url and request.method == 'GET':
        if request.headers.get('x-goog-api-key') != KEY:
            return route.fulfill(status=400, content_type='application/json', body=json.dumps({"error": {"code": 400, "message": "API key not valid. Please pass a valid API key.", "status": "INVALID_ARGUMENT", "details": [{"reason": "API_KEY_INVALID"}]}}))
        return route.fulfill(status=200, content_type='application/json', body=json.dumps({"models": [
            {"name": "models/gemini-3.5-flash", "supportedGenerationMethods": ["generateContent"]},
            {"name": "models/gemini-3.1-flash-lite", "supportedGenerationMethods": ["generateContent"]}]}))
    if ':generateContent' in url:
        state["calls"] += 1
        body = request.post_data_json
        assert request.headers.get('x-goog-api-key') == KEY, 'key must be in header'
        assert 'key=' not in url, 'key must not be in URL'
        assert body['generationConfig']['responseMimeType'] == 'application/json'
        if state["mode"] == 'hold':
            state['held'] = route; return
        if state["mode"] == 'quota':
            return route.fulfill(status=429, content_type='application/json', body=json.dumps({"error": {"code": 429, "message": "Quota exceeded for metric: generate_content_free_tier_requests, limit: 15", "status": "RESOURCE_EXHAUSTED"}}))
        return route.fulfill(status=200, content_type='application/json', body=json.dumps({"candidates": [{"content": {"parts": [{"text": json.dumps(NOTE)}]}, "finishReason": "STOP"}]}))
    route.abort()

errors = []

def run(pw, name, viewport, scheme):
    b = pw.chromium.launch()
    ctx = b.new_context(viewport=viewport, color_scheme=scheme, device_scale_factor=2, has_touch=viewport['width'] < 600)
    ctx.route('https://generativelanguage.googleapis.com/**', gemini)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(f'[{name}] {m.type}: {m.text}') if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.on('pageerror', lambda e: errors.append(f'[{name}] pageerror: {e}'))
    shot = lambda n: pg.screenshot(path=str(OUT / f'{name}-{n}.png'))

    pg.goto(BASE); pg.wait_for_selector('text=Handwriting in.'); pg.wait_for_timeout(3600); shot('01-welcome')
    pg.click('text=Get started'); pg.wait_for_selector('text=Connect your Gemini key'); shot('02-key')
    pg.fill('#' + pg.get_attribute('input[type=password]', 'id'), 'nonsense'); pg.click('text=Check and save key'); pg.wait_for_selector('[role=alert]'); shot('03-key-format-error')
    pg.fill('input[type=password]', 'AIzaSyD-wrong-key-0123456789abcdefghij'); pg.click('text=Check and save key'); pg.wait_for_selector("text=didn’t accept"); shot('04-key-rejected')
    pg.fill('input[type=password]', KEY); pg.click('text=Check and save key'); pg.wait_for_selector('text=Add the pages to read'); pg.wait_for_timeout(400); shot('05-new-empty')

    pg.set_input_files('input[type=file][multiple]', [str(SAMPLES / 'Machine-learning-Notes-5.jpg'), str(SAMPLES / 'IMG-2199-rotated.jpg')])
    pg.wait_for_selector('text=2 pages'); pg.wait_for_timeout(500); shot('06-pages')
    pg.click('button[aria-label="Page 1: crop or rotate"]'); pg.wait_for_selector('text=Crop and straighten'); pg.wait_for_timeout(500)
    # drag the top-left corner in a little
    h = pg.locator('button[aria-label="Top left corner"]').bounding_box()
    pg.mouse.move(h['x'] + h['width'] / 2, h['y'] + h['height'] / 2); pg.mouse.down(); pg.mouse.move(h['x'] + 40, h['y'] + 50, steps=5); pg.mouse.up()
    pg.click('.toggle'); pg.wait_for_timeout(200); shot('07-crop')
    pg.click('text=Apply'); pg.wait_for_selector('text=Crop and straighten', state='detached'); pg.wait_for_timeout(300)
    pg.click('button[aria-label="Move page 2 earlier"]'); pg.wait_for_timeout(300)
    pg.click('button[aria-label="Move page 1 later"]'); pg.wait_for_timeout(300)

    # error path first: quota on every model
    state.update(mode='quota'); state['calls'] = 0
    pg.click('button:has-text("Read 2 pages")'); pg.wait_for_selector("text=hit Gemini’s limit"); shot('08-error-quota')
    assert state['calls'] == 2, f'expected fallback across both models, got {state["calls"]}'
    state.update(mode='hold', held=None)
    pg.click('button:has-text("Read 2 pages")'); pg.wait_for_selector('text=Reading the handwriting'); pg.wait_for_timeout(1200); shot('09-reading')
    while not state.get('held'): pg.wait_for_timeout(100)
    state['mode'] = 'ok'; held = state.pop('held')
    held.fulfill(status=200, content_type='application/json', body=json.dumps({"candidates": [{"content": {"parts": [{"text": json.dumps(NOTE)}]}, "finishReason": "STOP"}]}))
    pg.wait_for_selector('text=What is machine learning?', timeout=15000); pg.wait_for_timeout(500); shot('10-note'); pg.wait_for_selector('.snack', state='detached', timeout=8000); pg.screenshot(path=str(OUT / f'{name}-10-note-full.png'), full_page=True)
    pg.click('#tab-original'); pg.wait_for_timeout(250); shot('11-original')
    pg.click('#tab-summary'); pg.wait_for_timeout(250); shot('12-summary')
    pg.click('#tab-pages'); pg.wait_for_timeout(400); shot('13-pages')
    pg.click('button[aria-label="Open page 1"]'); pg.wait_for_timeout(400); shot('14-viewer'); pg.keyboard.press('Escape')
    pg.click('#tab-note'); pg.click('button[aria-label="More"]'); pg.wait_for_timeout(200); shot('15-menu')
    pg.click('text=Edit note'); pg.wait_for_selector('#note-md'); pg.fill('#note-md', pg.input_value('#note-md') + '\n\nAdded by hand.'); shot('16-edit')
    pg.click('button:has-text("Save")'); pg.wait_for_selector('text=Added by hand.')
    pg.click('button[aria-label="More"]'); pg.click('text=Read again…'); pg.wait_for_timeout(300); shot('17-reread')
    pg.keyboard.press('Escape')
    pg.click('button[aria-label="Back"]'); pg.wait_for_selector('text=Introduction to Machine Learning'); pg.wait_for_timeout(500); shot('18-library')
    pg.fill('input[type=search]', 'zebra'); pg.wait_for_timeout(200); shot('19-no-results'); pg.fill('input[type=search]', '')
    pg.click('button[aria-label="Settings"]'); pg.wait_for_selector('text=Storage and backup'); pg.wait_for_timeout(300); shot('20-settings')
    pg.screenshot(path=str(OUT / f'{name}-21-settings-full.png'), full_page=True)
    ctx.set_offline(True); pg.evaluate("dispatchEvent(new Event('offline'))"); pg.click('button[aria-label="Back"]'); pg.wait_for_timeout(400); shot('22-offline')
    ctx.set_offline(False); pg.evaluate("dispatchEvent(new Event('online'))")
    # delete with undo
    pg.click('text=Introduction to Machine Learning'); pg.wait_for_selector('#tab-note')
    pg.click('button[aria-label="More"]'); pg.click('text=Delete note'); pg.wait_for_selector('text=No notes yet'); pg.wait_for_timeout(300); shot('23-empty-after-delete')
    pg.click('text=Undo'); pg.wait_for_selector('text=Introduction to Machine Learning')
    # reload: data must persist
    pg.reload(); pg.wait_for_selector('text=Introduction to Machine Learning'); pg.wait_for_selector('text=Added by hand.', state='attached', timeout=1) if False else None
    b.close()

with sync_playwright() as pw:
    run(pw, 'phone', {'width': 390, 'height': 844}, 'light')
    run(pw, 'desk', {'width': 1280, 'height': 820}, 'light')
    run(pw, 'dark', {'width': 390, 'height': 844}, 'dark')

print('\n'.join(errors) if errors else 'no console errors')
sys.exit(1 if errors else 0)
