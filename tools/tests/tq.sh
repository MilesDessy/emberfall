cd /home/claude && (curl -s -o /dev/null localhost:8123/index.html || (cd emberfall && nohup python3 -m http.server 8123 >/tmp/srv.log 2>&1 &)); sleep 1
timeout 90 python3 tests/tq_cmp.py 2>&1 | grep -A3 Traceback
python3 -c "
from PIL import Image;im=Image.open('Wyrm-trois-quarts.png');im=im.crop((0,0,im.width,1500));im.save('Wyrm-trois-quarts.png');im.crop((560,140,1020,620)).resize((920,960)).save('/tmp/z.png')"
