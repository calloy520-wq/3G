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
    out = {}
    for d in ('checkpoints', 'loras'):
        p = os.path.join(VOL, d)
        out[d] = sorted(os.listdir(p)) if os.path.isdir(p) else None
    return out


def train(job):
    inp = job['input']
    if inp.get('action') == 'ls':
        return ls(inp)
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
           '--network_train_unet_only', '--cache_text_encoder_outputs',
           '--cache_latents', '--cache_latents_to_disk',
           '--optimizer_type', 'AdamW8bit', '--learning_rate', str(inp.get('lr', 1e-4)),
           '--lr_scheduler', 'cosine', '--lr_warmup_steps', '50',
           '--train_batch_size', str(inp.get('batch', 2)),
           '--max_train_epochs', str(epochs),
           '--save_every_n_epochs', str(inp.get('save_every', max(1, epochs // 2))),
           '--mixed_precision', 'bf16', '--gradient_checkpointing', '--sdpa',
           '--max_data_loader_n_workers', '1', '--seed', '42', '--no_half_vae']
    p = subprocess.run(cmd, cwd='/sd-scripts', capture_output=True, text=True)
    log = (p.stdout + p.stderr)[-4000:]
    files = sorted(os.path.basename(f) for f in glob.glob(os.path.join(out_dir, name + '*.safetensors')))
    if p.returncode != 0:
        return {'error': 'train failed (%d)' % p.returncode, 'images': n_img, 'log': log}
    return {'ok': True, 'images': n_img, 'files': files, 'log': log[-1500:]}


runpod.serverless.start({'handler': train})
