
import sys
sys.path.append("/Users/chen/Desktop/抖音f2下载/f2_github/f2")

CONFIG_PATH = "/Users/chen/Desktop/抖音f2下载/douyin_f2_py/config/app.yaml"
# CONFIG_PATH = ""

import asyncio
import os
import re
import yaml
import httpx
from urllib.parse import quote
from flask import Flask, request, jsonify, Response, stream_with_context
from flask_cors import CORS
from f2.apps.douyin.handler import DouyinHandler

app = Flask(__name__)
CORS(app) # 必须开启，否则 Extension 无法跨域调用


def load_config():
    try:
        with open(CONFIG_PATH, 'r', encoding='utf-8') as f:
            data = yaml.safe_load(f)
            return data.get('douyin', {}) if data else {}
    except:
        return {}

DY_CONF = load_config()

# --- 2. Extension 专用接口 ---

@app.route('/api/download/<aweme_id>')
def download_proxy(aweme_id):
    """
    Extension 协同核心接口：
    支持传入 ?title=xxx 和 ?url=xxx (可选)
    """
    video_url = request.args.get('url')
    title = request.args.get('title', aweme_id)
    
    # 落实指令：文件名安全处理及 URL 编码
    safe_title = re.sub(r'[\\/:*?"<>|]', '_', title)[:100]
    encoded_filename = quote(f"{safe_title}.mp4")

    # 核心逻辑：如果 Extension 没给直连(只给了网页链接)或没给 URL，后端实时解析
    if not video_url or "www.douyin.com" in video_url or video_url == "undefined":
        print(f"🔍 Extension 请求 ID: {aweme_id}，正在解析真实流地址...")
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            handler = DouyinHandler({
                "cookie": DY_CONF.get('cookie', ""),
                "headers": {
                    "User-Agent": DY_CONF.get('headers', {}).get('User-Agent', 'Mozilla/5.0'),
                    "Referer": "https://www.douyin.com/"
                }
            })
            data = loop.run_until_complete(handler.fetch_one_video(aweme_id))
            res = data._to_raw()
            v = res.get("aweme_detail") or (res.get("aweme_list")[0] if res.get("aweme_list") else {})
            real_url = v.get("video", {}).get("play_addr", {}).get("url_list", [""])[0]
            if real_url:
                video_url = real_url
            else:
                return "解析失败，无法获取视频流", 404
        except Exception as e:
            return f"解析异常: {e}", 500
        finally:
            loop.close()

    # 代理流式下载
    headers = {
        "User-Agent": DY_CONF.get('headers', {}).get('User-Agent', 'Mozilla/5.0'),
        "Referer": "https://www.douyin.com/"
    }
    
    def generate():
        try:
            with httpx.stream("GET", video_url, headers=headers, follow_redirects=True, timeout=30) as r:
                for chunk in r.iter_bytes():
                    yield chunk
        except:
            pass
    
    return Response(
        stream_with_context(generate()), 
        content_type="video/mp4", 
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{encoded_filename}"
        }
    )

if __name__ == '__main__':
    print("🚀 Extension 协同后端已启动: http://127.0.0.1:5001")
    app.run(host='0.0.0.0', port=5001, debug=True)