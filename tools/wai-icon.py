"""圖鑑圖示固定流程（雲端 WAI，RunPod「ComfyUI 5.11.0」端點）。
用法：python3 tools/wai-icon.py 輸出資料夾 [代號...]      只畫（預設畫 status=redo 的）
      python3 tools/wai-icon.py --install 輸出資料夾 代號...   後處理並放進 assets/icons/i_<代號>.webp
規則：一次一張；至少湊滿 5 張才開機（不到 5 張先問她）。設定與每樣的提示在 tools/wai-icon.json。"""
import json, os, sys, time, base64, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); CFG = json.load(open(os.path.join(HERE, 'wai-icon.json'), encoding='utf-8'))
EP = 'https://api.runpod.ai/v2/oc4uw6wq5hanzw'
OLD_BG = (247, 238, 210)

def req(u, d=None):
    r = urllib.request.Request(u, data=json.dumps(d).encode() if d else None, headers={'Content-Type': 'application/json', 'Authorization': 'Bearer x'}, method='POST' if d else 'GET')
    return json.load(urllib.request.urlopen(r, timeout=60))

def workflow(k):
    it = CFG['items'][k]; pos = CFG['pos'].format(item=it['item']); neg = CFG['neg'] + (', ' + it['neg'] if it.get('neg') else '')
    seed = it.get('seed', CFG['seed']); n = CFG['size']
    return pos, neg, seed, {
        '4': {'class_type': 'CheckpointLoaderSimple', 'inputs': {'ckpt_name': CFG['model']}},
        '5': {'class_type': 'EmptyLatentImage', 'inputs': {'width': n, 'height': n, 'batch_size': 1}},
        '6': {'class_type': 'CLIPTextEncode', 'inputs': {'text': pos, 'clip': ['4', 1]}},
        '7': {'class_type': 'CLIPTextEncode', 'inputs': {'text': neg, 'clip': ['4', 1]}},
        '3': {'class_type': 'KSampler', 'inputs': {'seed': seed, 'steps': CFG['steps'], 'cfg': CFG['cfg'], 'sampler_name': CFG['sampler'], 'scheduler': CFG['scheduler'], 'denoise': 1, 'model': ['4', 0], 'positive': ['6', 0], 'negative': ['7', 0], 'latent_image': ['5', 0]}},
        '8': {'class_type': 'VAEDecode', 'inputs': {'samples': ['3', 0], 'vae': ['4', 2]}},
        '9': {'class_type': 'SaveImage', 'inputs': {'filename_prefix': 'p', 'images': ['8', 0]}}}

def draw(out, keys):
    os.makedirs(out, exist_ok=True)
    for k in keys:
        png = os.path.join(out, k + '.png')
        if os.path.exists(png): continue
        pos, neg, seed, wf = workflow(k)
        j = req(EP + '/run', {'input': {'workflow': wf}}); t0 = time.time()
        while True:
            s = req(EP + '/status/' + j['id'])
            if s['status'] not in ('IN_QUEUE', 'IN_PROGRESS'): break
            if time.time() - t0 > 600: sys.exit(k + ' 逾時')
            time.sleep(4)
        if s['status'] != 'COMPLETED': sys.exit(k + ' 失敗：' + str(s.get('error', ''))[:300])
        im = s['output']['images'][0]; d = im['data'] if isinstance(im, dict) else im
        open(png, 'wb').write(base64.b64decode(d.split(',')[-1]))
        json.dump({'key': k, 'pos': pos, 'neg': neg, 'seed': seed, 'model': CFG['model'], 'size': CFG['size'], 'steps': CFG['steps'], 'cfg': CFG['cfg'], 'sampler': CFG['sampler']}, open(os.path.join(out, k + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print(k, 'ok', round(time.time() - t0), 's', flush=True)

def post(png):
    import numpy as np
    from PIL import Image
    a = np.asarray(Image.open(png).convert('RGB'), dtype=float)
    bg = np.concatenate([a[:40, :40].reshape(-1, 3), a[:40, -40:].reshape(-1, 3)]).mean(0)
    ys, xs = np.where(np.abs(a - bg).sum(2) > 40)
    if len(xs):
        h, w = a.shape[:2]; cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
        s = min(max(max(xs.max() - xs.min(), ys.max() - ys.min()) * 1.18, 400), w, h)
        L = int(min(max(cx - s / 2, 0), w - s)); T = int(min(max(cy - s / 2, 0), h - s)); a = a[T:T + int(s), L:L + int(s)]
    a = a * (np.array(OLD_BG) / bg)
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8')).resize((160, 160), Image.LANCZOS)

if __name__ == '__main__':
    args = sys.argv[1:]
    if args and args[0] == '--install':
        src, keys = args[1], args[2:]
        for k in keys:
            post(os.path.join(src, k + '.png')).save(os.path.join(HERE, '..', 'assets', 'icons', 'i_' + k + '.webp'), quality=82, method=6); print('放進遊戲', k)
    else:
        out, keys = args[0], args[1:] or [k for k, v in CFG['items'].items() if v.get('status') == 'redo']
        draw(out, keys)
