"""Q 版新姿勢：在她電腦上跑（打本機 ComfyUI），一次一張，畫到 輸出資料夾/<樣子>_<姿勢>.png（已有就跳過）。
用法：python tools/chibi-pose.py 輸出資料夾 [樣子_姿勢 ...]   不給就畫全部 24 張
      python tools/chibi-pose.py --install 輸出資料夾 樣子_姿勢 ...  去背、縮成高 512 放進 assets/chibi
ComfyUI 網址預設 http://127.0.0.1:8188（環境變數 COMFY 可改）。設定在 tools/chibi-poses.json。"""
import json, os, sys, time, urllib.request, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); CFG = json.load(open(os.path.join(HERE, 'chibi-poses.json'), encoding='utf-8'))
COMFY = os.environ.get('COMFY', 'http://127.0.0.1:8188')

def call(path, d=None):
    r = urllib.request.Request(COMFY + path, data=json.dumps(d).encode() if d else None, headers={'Content-Type': 'application/json'})
    return urllib.request.urlopen(r, timeout=60).read()

def workflow(look, pose):
    pos = CFG['pos'].format(look=CFG['looks'][look], pose=CFG['poses'][pose]); neg = CFG['neg']; C = CFG
    return pos, neg, {
        '4': {'class_type': 'CheckpointLoaderSimple', 'inputs': {'ckpt_name': C['model']}},
        '5': {'class_type': 'EmptyLatentImage', 'inputs': {'width': C['w'], 'height': C['h'], 'batch_size': 1}},
        '6': {'class_type': 'CLIPTextEncode', 'inputs': {'text': pos, 'clip': ['4', 1]}},
        '7': {'class_type': 'CLIPTextEncode', 'inputs': {'text': neg, 'clip': ['4', 1]}},
        '3': {'class_type': 'KSampler', 'inputs': {'seed': C['seed'], 'steps': C['steps'], 'cfg': C['cfg'], 'sampler_name': C['sampler'], 'scheduler': C['scheduler'], 'denoise': 1, 'model': ['4', 0], 'positive': ['6', 0], 'negative': ['7', 0], 'latent_image': ['5', 0]}},
        '8': {'class_type': 'VAEDecode', 'inputs': {'samples': ['3', 0], 'vae': ['4', 2]}},
        '9': {'class_type': 'SaveImage', 'inputs': {'filename_prefix': 'chibi_pose', 'images': ['8', 0]}}}

def draw(out, keys):
    os.makedirs(out, exist_ok=True)
    for key in keys:
        png = os.path.join(out, key + '.png')
        if os.path.exists(png): continue
        look, pose = key.rsplit('_', 1)
        pos, neg, wf = workflow(look, pose); t0 = time.time()
        pid = json.loads(call('/prompt', {'prompt': wf}))['prompt_id']
        while True:
            h = json.loads(call('/history/' + pid))
            if pid in h and h[pid].get('outputs'): break
            if time.time() - t0 > 300: sys.exit(key + ' 逾時')
            time.sleep(2)
        im = h[pid]['outputs']['9']['images'][0]
        q = 'filename=' + urllib.parse.quote(im['filename']) + '&subfolder=' + urllib.parse.quote(im['subfolder']) + '&type=' + im['type']
        open(png, 'wb').write(call('/view?' + q))
        json.dump({'key': key, 'pos': pos, 'neg': neg, 'seed': CFG['seed']}, open(os.path.join(out, key + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print(key, 'ok', round(time.time() - t0), 's', flush=True)

def install(src, keys):
    from PIL import Image
    for key in keys:
        look, pose = key.rsplit('_', 1); tmp = os.path.join(src, key + '_cut.png')
        subprocess.run([sys.executable, os.path.join(HERE, 'cutout-white.py'), os.path.join(src, key + '.png'), tmp], check=True)
        im = Image.open(tmp).convert('RGBA'); im = im.crop(im.getbbox()); im = im.resize((round(im.width * 512 / im.height), 512), Image.LANCZOS)
        im.save(os.path.join(HERE, '..', 'assets', 'chibi', look, pose + '.webp'), quality=85, method=6); print('放進遊戲', key)

if __name__ == '__main__':
    import urllib.parse
    a = sys.argv[1:]
    if a and a[0] == '--install': install(a[1], a[2:])
    else: draw(a[0], a[1:] or [l + '_' + p for p in CFG['poses'] for l in CFG['looks']])
