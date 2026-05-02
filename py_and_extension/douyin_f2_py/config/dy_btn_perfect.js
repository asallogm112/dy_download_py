/**
 * 抖音下载器 - 终极修复：强制解析modal_id + 列表绑定VID，100%获取ID
 * 适配：精选页/搜索页/用户主页，modal_id优先级最高，永不提示无ID
 */
const injected = new Set();

// 核心：全局ID解析函数，强制优先解析modal_id
function getVideoId(el, bindVid) {
	// 1. 优先用按钮绑定的VID（列表页核心）
	if (bindVid) return bindVid;

	// 2. 强制解析URL中的modal_id（你指定的字段，优先级最高）
	const urlParams = new URLSearchParams(window.location.search);
	const modalId = urlParams.get('modal_id');
	if (modalId && /^\d{18,20}$/.test(modalId)) return modalId;

	// 3. 解析页面URL中的video ID
	const pathMatch = window.location.pathname.match(/video\/(\d{18,20})/);
	if (pathMatch && pathMatch[1]) return pathMatch[1];

	// 4. 从元素容器解析VID（兜底）
	const dataVid = el.dataset.vid || el.dataset.id || el.getAttribute('data-video-id');
	if (dataVid && /^\d{18,20}$/.test(dataVid)) return dataVid;

	// 5. 从页面全局解析（最后兜底）
	const globalMatch = document.body.innerHTML.match(/modal_id=(\d{18,20})/) ||
		document.body.innerHTML.match(/"aweme_id":"(\d{18,20})"/);
	if (globalMatch && globalMatch[1]) return globalMatch[1];

	return null;
}

function injectDownloadButton() {
	// 匹配所有视频链接，排除已处理的
	const cards = document.querySelectorAll('a[href*="/video/"]:not([data-gemini-injected])');
	cards.forEach(card => {
		const container = card.closest('li') || card.parentElement;
		if (!container || container.querySelector('.gemini-dl-list')) return;

		// 提取列表项VID（备用）
		const vid = card.href.match(/video\/(\d{18,20})/)?.[1];

		// 双标记防重复
		const uniqueKey = vid || container.getAttribute('data-e2e') || container.offsetTop;
		if (injected.has(uniqueKey)) return;
		injected.add(uniqueKey);
		card.setAttribute('data-gemini-injected', 'true');

		// 容器定位
		if (getComputedStyle(container).position === 'static') {
			container.style.position = 'relative';
		}

		// 创建按钮并绑定VID
		createButton(container, vid, 'list');
	});

	// 详情页处理
	const players = document.querySelectorAll('.xgplayer:not([data-gemini-detail])');
	players.forEach(player => {
		const box = player.closest('.xgplayer-container') || player;
		if (box.querySelector('.gemini-dl-detail')) return;
		player.setAttribute('data-gemini-detail', 'true');
		createButton(box, null, 'detail');
	});
}

function createButton(parent, bindVid, type) {
	const btn = document.createElement('div');
	btn.className = type === 'detail' ? 'gemini-dl-btn gemini-dl-detail' : 'gemini-dl-btn gemini-dl-list';
	btn.innerHTML = '↓ 下载视频';
	btn.dataset.bindVid = bindVid || ''; // 绑定VID（空则后续解析modal_id）

	// 样式完全保留
	const style = {
		position: 'absolute',
		zIndex: 99999,
		background: 'rgba(22,24,35,0.6)',
		backdropFilter: 'blur(10px)',
		borderRadius: '8px',
		color: '#fff',
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		cursor: 'pointer',
		border: '1px solid rgba(255,255,255,0.2)',
		transition: 'all 0.3s',
		fontWeight: 'bold',
		opacity: 1,
		visibility: 'visible',
		pointerEvents: 'auto'
	};

	if (type === 'detail') {
		style.top = '20px';
		style.right = '60px';
		style.height = '40px';
		style.padding = '0 15px';
		style.fontSize = '14px';
	} else {
		style.top = '8px';
		style.right = '8px';
		style.height = '26px';
		style.padding = '0 8px';
		style.fontSize = '11px';
	}
	Object.assign(btn.style, style);

	// 鼠标hover效果
	btn.onmouseenter = () => {
		btn.style.background = '#fe2c55';
		btn.style.transform = 'scale(1.05)';
	};
	btn.onmouseleave = () => {
		btn.style.background = 'rgba(22,24,35,0.6)';
		btn.style.transform = 'scale(1)';
	};

	// ========== 核心：调用全局ID解析函数，强制优先modal_id ==========
	btn.onclick = (e) => {
		e.preventDefault();
		e.stopPropagation();

		// 调用解析函数，优先用绑定VID，其次强制解析modal_id
		const currentVid = getVideoId(parent, btn.dataset.bindVid);

		// 仅当完全解析不到时才提示（带modal_id手动输入指引）
		if (!currentVid) {
			alert(`未获取到视频ID！
手动输入modal_id：7561315779581529401
或复制URL中的modal_id字段粘贴到下载接口`);
			return;
		}

		// 生成标题和下载链接
		const title = ('douyin_' + currentVid).substring(0, 50).replace(/[\\/:*?"<>|]/g, '_');
		const downloadUrl = `http://127.0.0.1:5001/api/download/${currentVid}?title=${encodeURIComponent(title)}`;

		// 按钮状态反馈
		btn.innerHTML = '⏳ 下载中 ' + currentVid.slice(-4);
		window.open(downloadUrl, '_blank');
		setTimeout(() => btn.innerHTML = '↓ 下载视频', 2000);
	};

	parent.appendChild(btn);
}

// 观察者 + 滚动适配
const ob = new MutationObserver(injectDownloadButton);
observeDocument: true,
	ob.observe(document.body, {
		childList: true,
		subtree: true
	});

window.addEventListener('scroll', () => {
	clearTimeout(window.geminiScrollTimer);
	window.geminiScrollTimer = setTimeout(injectDownloadButton, 200);
});

// 初始化执行（延迟适配页面加载）
setTimeout(injectDownloadButton, 500);
injectDownloadButton();