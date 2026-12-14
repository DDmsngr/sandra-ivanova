"""Browser integration; restores the test edit through the versioned API."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json

root=Path(__file__).resolve().parents[1]
out=root/'test-results';out.mkdir(exist_ok=True)
url='http://127.0.0.1:5187'
original=json.loads((root/'src/data/site.json').read_text(encoding='utf-8'))
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,channel='chrome')
    context=browser.new_context(viewport={'width':1440,'height':1000})
    page=context.new_page()
    page.set_default_timeout(10000)
    errors=[];uploads=[];token='';saved=False;last_sha=''
    page.on('pageerror',lambda err:errors.append(str(err)))
    try:
        page.goto(url+'/#/admin');page.wait_for_load_state('networkidle')
        page.get_by_role('button',name='Открыть редактор',exact=True).click()
        expect(page.get_by_label('Имя',exact=True)).to_have_value('Сандра')
        token=page.evaluate("sessionStorage.getItem('sandra-admin:local:session')")
        headers={'Origin':url,'X-Sandra-Admin':'1','Authorization':'Bearer '+token}
        page.get_by_label('Имя',exact=True).fill('Сандра — проверка')
        page.get_by_role('button',name='Контакты',exact=True).click()
        page.get_by_label('Телефон для отображения',exact=True).fill('+7 926 116-45-17 · тест')
        page.get_by_role('button',name='Главный экран').click()
        expect(page.get_by_label('Имя',exact=True)).to_have_value('Сандра — проверка')
        with page.expect_popup() as preview:
            page.get_by_role('button',name='Предпросмотр',exact=True).click()
        draft=preview.value;draft.wait_for_load_state('networkidle')
        assert 'Сандра — проверка' in draft.locator('.signature').inner_text();draft.close()
        with page.expect_response(lambda r:r.url.endswith('/api/save') and r.request.method=='POST') as result:
            page.get_by_role('button',name='Сохранить всё',exact=True).click()
        assert result.value.status==200
        last_sha=result.value.json()['sha'];saved=True
        expect(page.get_by_role('button',name='Сохранить всё',exact=True)).to_be_disabled()
        page.reload();page.wait_for_load_state('networkidle')
        expect(page.get_by_label('Имя',exact=True)).to_have_value('Сандра — проверка')
        view=page.context.new_page();view.goto(url);view.wait_for_load_state('networkidle')
        assert 'Сандра — проверка' in view.locator('.signature').inner_text();view.close()
        # Restore saved content before testing unsaved editor actions.
        restore=page.request.post(url+'/api/save',headers=headers,data={'data':original,'sha':last_sha})
        assert restore.status==200,restore.text()
        saved=False
        page.get_by_role('button',name='Загрузить сохранённую версию',exact=True).click()
        expect(page.get_by_label('Имя',exact=True)).to_have_value('Сандра')
        page.get_by_role('button',name='Фильмография',exact=True).click()
        page.get_by_role('button',name='Добавить: работы',exact=True).click()
        assert page.locator('.editor-item').count()==33
        page.locator('.editor-item').last.locator('summary').click()
        page.locator('.editor-item').last.get_by_label('Название проекта',exact=True).fill('Проверка добавления')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Отменить в разделе',exact=True).click()
        assert page.locator('.editor-item').count()==32
        page.get_by_role('button',name='Фотографии',exact=True).click()
        first=page.locator('.editor-item').first
        first.locator('summary').click()
        first.get_by_role('button',name='Опустить запись 1',exact=True).click()
        assert 'Портрет' in page.locator('.editor-item').first.locator('summary').inner_text()
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Отменить в разделе',exact=True).click()
        first=page.locator('.editor-item').first
        if not first.evaluate('(el)=>el.open'):first.locator('summary').click()
        with page.expect_response(lambda r:r.url.endswith('/api/upload')) as upload:
            first.get_by_label('Загрузить фотографию',exact=True).set_input_files(str(root/'public/photos/model-1.webp'))
        assert upload.value.status==200;uploads.append(upload.value.json()['url'])
        expect(page.get_by_role('button',name='Сохранить всё',exact=True)).to_be_enabled()
        assert first.locator('.image-editor>img').get_attribute('src').startswith('blob:')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Отменить в разделе',exact=True).click()
        page.get_by_role('button',name='Анкета и резюме',exact=True).click()
        with page.expect_response(lambda r:r.url.endswith('/api/upload')) as upload:
            page.get_by_label('Загрузить PDF',exact=True).set_input_files(str(root/'public/sandra-ivanova-cv.pdf'))
        assert upload.value.status==200;uploads.append(upload.value.json()['url'])
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Отменить в разделе',exact=True).click()
        page.get_by_role('button',name='Главный экран',exact=True).click()
        page.screenshot(path=str(out/'admin-desktop.png'),full_page=True)
        for width in [360,390,768,1024,1440]:
            page.set_viewport_size({'width':width,'height':900})
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        page.set_viewport_size({'width':390,'height':844})
        page.screenshot(path=str(out/'admin-mobile.png'),full_page=True)
        page.get_by_label('Имя',exact=True).fill('Черновик для восстановления')
        page.once('dialog',lambda dialog:dialog.accept())
        page.reload();page.wait_for_load_state('networkidle')
        expect(page.get_by_label('Имя',exact=True)).to_have_value('Черновик для восстановления')
        page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Отменить в разделе',exact=True).click()
        page.get_by_label('Имя',exact=True).fill('Временный текст')
        page.get_by_label('Имя',exact=True).fill('Сандра')
        expect(page.get_by_role('button',name='Сохранить всё',exact=True)).to_be_disabled()
        page.reload();page.wait_for_load_state('networkidle')
        expect(page.get_by_label('Имя',exact=True)).to_have_value('Сандра')
        page.get_by_role('button',name='Выйти',exact=True).click()
        expect(page.get_by_role('button',name='Открыть редактор',exact=True)).to_be_visible()
        assert not errors,errors
        print('Admin: login, per-section drafts, preview, save, reload, live data, add/reorder, image/PDF upload, revert, recovery, mobile layout and logout passed.')
    finally:
        if saved:
            restored=page.request.post(url+'/api/save',headers={'Origin':url,'X-Sandra-Admin':'1','Authorization':'Bearer '+token},data={'data':original,'sha':last_sha})
            assert restored.status==200,'Test restore conflict; do not overwrite externally edited data.'
        for upload in uploads:
            path=(root/'public'/upload.lstrip('/')).resolve()
            assert path.parent==(root/'public/uploads').resolve()
            path.unlink(missing_ok=True)
        browser.close()

