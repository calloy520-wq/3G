"""RunPod Serverless LoRA 訓練 handler。

input:
  action: "train"（預設）或 "ls"（列出 volume 的模型，檢查用）
  name:   LoRA 檔名（例 baizhi），也是資料夾的觸發詞
  zip_b64: 資料集 zip（圖片＋同名 .txt 標籤）base64
  ckpt:   底模檔名（預設 wai.safetensors）
  repeats / epochs / dim / alpha / lr / batch / resolution：可選
"""
import base64, glob, io, os, subprocess, zipfile
import runpod

VOL = '/runpod-volume/models'


def ls(_):
    out = {'ver': 6}
    for d in ('checkpoints', 'loras'):
        p = os.path.join(VOL, d)
        out[d] = sorted('%s (%d MB)' % (f, os.path.getsize(os.path.join(p, f)) >> 20) for f in os.listdir(p)) if os.path.isdir(p) else None
    return out


ALLOW_RM = {'ChenkinNoob-XL-V0.2.safetensors'}   # 只准刪這個備用模型，WAI 絕對不動


def get(inp):
    """分段取回 loras/ 裡的檔案：{file, offset, size} → base64"""
    f = os.path.join(VOL, 'loras', os.path.basename(inp['file']))
    total = os.path.getsize(f)
    off, size = int(inp.get('offset', 0)), int(inp.get('size', 7000000))
    with open(f, 'rb') as fh:
        fh.seek(off)
        data = fh.read(size)
    return {'total': total, 'offset': off, 'len': len(data), 'b64': base64.b64encode(data).decode()}


def rm(inp):
    name = os.path.basename(inp['file'])
    if name not in ALLOW_RM:
        return {'error': 'not allowed: ' + name}
    f = os.path.join(VOL, 'checkpoints', name)
    if not os.path.exists(f):
        return {'error': 'not found', 'checkpoints': ls(inp)['checkpoints']}
    os.remove(f)
    return {'ok': True, 'removed': name, 'checkpoints': ls(inp)['checkpoints']}


def train(job):
    inp = job['input']
    act = inp.get('action')
    if act == 'ls':
        return ls(inp)
    if act == 'get':
        return get(inp)
    if act == 'rm':
        return rm(inp)
    name = ''.join(c for c in inp['name'] if c.isalnum() or c in '-_')
    repeats = int(inp.get('repeats', 10))
    root = '/tmp/ds'
    img_dir = os.path.join(root, 'img', '%d_%s' % (repeats, name))
    os.makedirs(img_dir, exist_ok=True)
    zipfile.ZipFile(io.BytesIO(base64.b64decode(inp['zip_b64']))).extractall(img_dir)
    n_img = len([f for f in os.listdir(img_dir) if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp'))])
    out_dir = os.path.join(VOL, 'loras')
    os.makedirs(out_dir, exist_ok=True)
    ckpt = os.path.join(VOL, 'checkpoints', inp.get('ckpt', 'wai.safetensors'))
    epochs = int(inp.get('epochs', 8))
    cmd = ['python', 'sdxl_train_network.py',
           '--pretrained_model_name_or_path', ckpt,
           '--train_data_dir', os.path.join(root, 'img'),
           '--output_dir', out_dir, '--output_name', name,
           '--save_model_as', 'safetensors', '--save_precision', 'fp16',
           '--resolution', str(inp.get('resolution', '1024,1024')),
           '--enable_bucket', '--min_bucket_reso', '640', '--max_bucket_reso', '1536', '--bucket_no_upscale',
           '--caption_extension', '.txt',
           '--network_module', 'networks.lora',
           '--network_dim', str(inp.get('dim', 16)), '--network_alpha', str(inp.get('alpha', 8)),
           '--cache_latents', '--cache_latents_to_disk',
           '--optimizer_type', 'AdamW8bit', '--learning_rate', str(inp.get('lr', 1e-4)),
           '--lr_scheduler', 'cosine', '--lr_warmup_steps', '50',
           '--train_batch_size', str(inp.get('batch', 2)),
           '--max_train_epochs', str(epochs),
           '--save_every_n_epochs', str(inp.get('save_every', max(1, epochs // 2))),
           '--mixed_precision', 'bf16', '--gradient_checkpointing', '--sdpa',
           '--max_data_loader_n_workers', '1', '--seed', '42', '--no_half_vae']
    if inp.get('te'):   # 連 text encoder 一起練（觸發詞才學得進去），學習率較低
        cmd += ['--text_encoder_lr', str(inp.get('te_lr', 5e-5)), '--unet_lr', str(inp.get('lr', 1e-4))]
    else:
        cmd += ['--network_train_unet_only', '--cache_text_encoder_outputs']
    p = subprocess.run(cmd, cwd='/sd-scripts', capture_output=True, text=True)
    log = (p.stdout + p.stderr)[-4000:]
    files = sorted(os.path.basename(f) for f in glob.glob(os.path.join(out_dir, name + '*.safetensors')))
    if p.returncode != 0:
        return {'error': 'train failed (%d)' % p.returncode, 'images': n_img, 'log': log}
    return {'ok': True, 'images': n_img, 'files': files, 'log': log[-1500:]}


runpod.serverless.start({'handler': train})
