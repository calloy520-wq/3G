"""讓 torchvision 對上目前的 torch 版本（只在建置時跑，不需要 GPU）。"""
import subprocess, sys
import torch
major, minor = (int(x) for x in torch.__version__.split('+')[0].split('.')[:2])
tv = '0.%d' % (minor + 15) if major == 2 else None   # torch 2.5→0.20、2.6→0.21、2.7→0.22、2.8→0.23 …
cu = (torch.version.cuda or '').replace('.', '')
idx = 'https://download.pytorch.org/whl/cu' + cu if cu else 'https://download.pytorch.org/whl/cpu'
print('torch', torch.__version__, '-> torchvision', tv, idx, flush=True)
subprocess.check_call([sys.executable, '-m', 'pip', 'install', '--no-deps', '--index-url', idx, 'torchvision==%s.*' % tv])
out = subprocess.check_output([sys.executable, '-c', 'import torch, torchvision; torchvision.ops.nms; print(torch.__version__, torchvision.__version__)'])
print(out.decode(), flush=True)
