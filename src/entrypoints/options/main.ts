import { browser } from 'wxt/browser'
import { listModels, testConnection } from '@/utils/aiProvider'
import { clearProvider, loadProvider, saveProvider, loadCustomRule, saveCustomRule } from '@/utils/aiProviderStorage'
import type { ProviderConfig } from '@/utils/aiProvider'
import { providerUrl } from '@/utils/aiProvider'
import './style.css'

const input = (id: string) => document.querySelector<HTMLInputElement>('#' + id)!
const form = document.querySelector('form')!
const status = document.querySelector('#status')!
const models = document.querySelector<HTMLSelectElement>('#modelSelect')!
const fields = [input('base'), input('key'), input('model')] as const
const [base, apiKey, model] = fields
const rule = document.querySelector<HTMLTextAreaElement>('#customRule')!

function render(config?: ProviderConfig) {
  base.value = config?.baseUrl ?? ''
  apiKey.value = config?.apiKey ?? ''
  model.value = config?.model ?? ''
  models.replaceChildren(Object.assign(document.createElement('option'), { value: '', textContent: '选择已获取模型' }))
  models.disabled = true
}

async function run(action: 'load' | 'test' | 'save' | 'clear' | 'init') {
  const config = { baseUrl: base.value.trim(), apiKey: apiKey.value.trim(), model: model.value.trim() }
  const controls = form.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input,button,textarea')
  controls.forEach(el => { el.disabled = true })
  status.textContent = '处理中…'
  try {
    if (action === 'init') {
      render(await loadProvider())
      rule.value = await loadCustomRule()
      status.textContent = ''
      return
    }
    if (action === 'clear') {
      await clearProvider()
      render()
      rule.value = ''
      status.textContent = '已清除设置'
      return
    }
    const url = new URL(providerUrl(config.baseUrl, 'models'))
    if (!config.apiKey) throw new Error('请填写 API Key')
    if (action !== 'load' && !config.model) throw new Error('请选择或填写模型 ID')
    if (action !== 'save' && !await browser.permissions.request({ origins: ['https://' + url.hostname + '/*'] })) {
      throw new Error('未授予供应商域名访问权限')
    }
    if (action === 'load') {
      const ids = await listModels(config)
      models.replaceChildren(Object.assign(document.createElement('option'), { value: '', textContent: ids.length ? '选择模型' : '模型列表为空' }), ...ids.map(id => Object.assign(document.createElement('option'), { value: id, textContent: id })))
      models.disabled = ids.length === 0
      if (!model.value && ids[0]) model.value = ids[0]
      models.value = model.value
      status.textContent = ids.length ? '已获取 ' + ids.length + ' 个模型，在下拉菜单中选择' : '列表为空，请手动输入模型 ID'
    } else if (action === 'test') {
      await testConnection(config)
      status.textContent = '连接成功。点击「保存设置」后可用于职位分析。'
    } else {
      await saveProvider(config)
      await saveCustomRule(rule.value.trim())
      status.textContent = '已保存。返回职位详情即可使用。'
    }
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : '操作失败'
  } finally {
    controls.forEach(el => { el.disabled = false })
  }
}
base.addEventListener('input', () => { models.replaceChildren(Object.assign(document.createElement('option'), { value: '', textContent: '获取模型列表以选择' })); models.disabled = true; model.value = '' })
models.addEventListener('change', () => { if (models.value) model.value = models.value })
for (const action of ['load', 'test', 'clear'] as const) {
  document.querySelector('#' + action)!.addEventListener('click', () => void run(action))
}
form.addEventListener('submit', event => { event.preventDefault(); void run('save') })
void run('init')
