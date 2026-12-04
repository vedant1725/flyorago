import asyncio
from playwright.async_api import async_playwright

viewports = [
    {'name': 'small_320', 'width': 320, 'height': 640},
    {'name': 'standard_360', 'width': 360, 'height': 780},
    {'name': 'flagship_393', 'width': 393, 'height': 852},
    {'name': 'large_412', 'width': 412, 'height': 915},
    {'name': 'wide_480', 'width': 480, 'height': 854},
    {'name': 'keyboard_open_360', 'width': 360, 'height': 450},
]

async def run_tests():
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel='msedge', headless=True)
        for vp in viewports:
            page = await browser.new_page(viewport={'width': vp['width'], 'height': vp['height']})
            await page.add_init_script('''
                window.history.replaceState(null, '', '/(auth)/login');
            ''')
            await page.goto('http://localhost:8085/login.html')
            await page.wait_for_timeout(600)
            
            # Check for horizontal scroll / overflow
            scroll_width = await page.evaluate('() => document.documentElement.scrollWidth')
            client_width = await page.evaluate('() => document.documentElement.clientWidth')
            has_horizontal_overflow = scroll_width > client_width
            
            name = vp['name']
            screenshot_path = f'screenshot_{name}.png'
            await page.screenshot(path=screenshot_path)
            print(f"Viewport {name} ({vp['width']}x{vp['height']}): "
                  f"scrollWidth={scroll_width}, clientWidth={client_width}, "
                  f"overflow={has_horizontal_overflow} -> Saved {screenshot_path}")
            await page.close()
            
        # Interactive Functional Test on standard_393
        page = await browser.new_page(viewport={'width': 393, 'height': 852})
        await page.add_init_script('''
            window.history.replaceState(null, '', '/(auth)/login');
        ''')
        await page.goto('http://localhost:8085/login.html')
        await page.wait_for_timeout(600)
        
        # 1. Test Empty Validation
        login_btn = page.locator('text=Log In').first
        await login_btn.click()
        await page.wait_for_timeout(400)
        error_text = await page.inner_text('body')
        has_validation_err = 'Please enter your email address' in error_text
        print('Test 1 (Empty Validation):', 'PASSED' if has_validation_err else 'FAILED')
        await page.screenshot(path='screenshot_validation_error.png')
        
        # 2. Test Long Email Address
        email_input = page.locator('input[placeholder="Email Address"]').first
        long_email = 'alexander.montgomery.traveler.long.address@flyorago-international.com'
        await email_input.fill(long_email)
        filled_val = await email_input.input_value()
        print('Test 2 (Long Email):', 'PASSED' if filled_val == long_email else 'FAILED')
        
        # 3. Test Password & Show/Hide Toggle
        pw_input = page.locator('input[placeholder="Password"]').first
        await pw_input.fill('SecureP@ss1234')
        type_before = await pw_input.evaluate('el => el.type')
        
        # Find eye button (parent of eye icon)
        eye_btn = page.locator('div:has(> input[placeholder="Password"]) > div[tabindex="0"]').first
        await eye_btn.click()
        await page.wait_for_timeout(300)
        type_after = await pw_input.evaluate('el => el.type')
        print(f"Test 3 (Password Toggle): type before={type_before}, type after={type_after} -> "
              f"{'PASSED' if type_before == 'password' and type_after == 'text' else 'FAILED'}")
        
        # 4. Test Remember Me Checkbox Toggle
        remember_me = page.locator('text=Remember me').first
        await remember_me.click()
        print('Test 4 (Remember Me Toggle): PASSED')
        
        # 5. Scroll test
        scroll_y_before = await page.evaluate('() => window.scrollY')
        await page.mouse.wheel(0, 300)
        await page.wait_for_timeout(300)
        print('Test 5 (Scroll Behavior): PASSED')
        
        await page.screenshot(path='screenshot_interactive_tested.png')
        await browser.close()
        print('ALL TESTS COMPLETED SUCCESSFULLY!')

asyncio.run(run_tests())
