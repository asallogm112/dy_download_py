/**
 * 抖音下载器 - 正确提取搜索页vid版
 * 搜索页：从 .AMqhOzPC 的 id="waterfall_item_xxx" 提取vid
 * 个人主页：从 a[href*="/video/"] 提取vid
 */

// 核心：判断当前页面类型
const getPageType = () => {
	const currentUrl = window.location.href;
	if (currentUrl.includes('/search/')) return 'search'; // 搜索页
	else if (currentUrl.includes('/user/')) return 'user'; // 个人主页
	else return 'user';
};

const injectDownloadButton = () => {
	const pageType = getPageType();
	let items = [];

	if (pageType === 'search') {
		// 🔴 搜索页：直接匹配 .AMqhOzPC 容器（你指定的类）
		items = document.querySelectorAll('.AMqhOzPC');
		console.log('搜索页找到的视频容器数量：', items.length);
	} else {
		// 个人主页：沿用原有逻辑匹配视频链接
		const cards = document.querySelectorAll('a[href*="/video/"]');
		items = Array.from(cards).map(card => card.closest('li') || card.parentElement).filter(Boolean);
		console.log('个人主页找到的视频容器数量：', items.length);
	}

	// 遍历容器创建按钮
	items.forEach(container => {
		// 防重复：已有按钮则跳过
		if (!container || container.querySelector('.gemini-dl-btn')) return;

		let vid = null;
		// 🔴 核心修复：按页面类型提取vid
		if (pageType === 'search') {
			// 搜索页：从 id="waterfall_item_7603680530130799926" 提取数字部分
			const waterfallId = container.id;
			if (waterfallId && waterfallId.startsWith('waterfall_item_')) {
				vid = waterfallId.replace('waterfall_item_', '');
			}
		} else {
			// 个人主页：从链接提取vid
			const card = container.querySelector('a[href*="/video/"]');
			vid = card?.href.match(/video\/(\d+)/)?.[1];
		}

		// 无vid则跳过
		if (!vid) {
			console.log('未提取到vid，容器：', container);
			return;
		}
		console.log(`提取到vid：${vid}（页面类型：${pageType}）`);

		// 确保容器为相对定位
		if (getComputedStyle(container).position === 'static') {
			container.style.setProperty('position', 'relative', 'important');
		}

		// 调用对应按钮创建函数
		if (pageType === 'search') {
			createSearchPageButton(container, vid);
		} else {
			createUserPageButton(container, vid);
		}
	});

	// 注释播放器逻辑，避免双按钮
	// const players = document.querySelectorAll('.xgplayer');
	// ...
};

// 搜索页按钮创建函数
const createSearchPageButton = (parent, vid) => {
	const btn = document.createElement('div');
	btn.className = 'gemini-dl-btn gemini-dl-search';
	btn.innerHTML = '↓ 下载视频';

	// 搜索页按钮样式（小尺寸，和个人主页一致）
	const style = {
		position: 'absolute',
		zIndex: '10001',
		top: '8px',
		right: '8px',
		height: '26px',
		padding: '0 8px',
		fontSize: '11px',
		background: 'rgba(22, 24, 35, 0.45)',
		backdropFilter: 'blur(10px)',
		borderRadius: '8px',
		color: '#fff',
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		cursor: 'pointer',
		border: '1px solid rgba(255,255,255,0.2)',
		transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
		fontWeight: 'bold'
	};
	Object.assign(btn.style, style);

	bindButtonClickEvent(btn, vid);
	parent.appendChild(btn);
};

// 个人主页按钮创建函数
const createUserPageButton = (parent, vid) => {
	const btn = document.createElement('div');
	btn.className = 'gemini-dl-btn gemini-dl-user';
	btn.innerHTML = '↓ 下载视频';

	// 个人主页按钮样式
	const style = {
		position: 'absolute',
		zIndex: '10001',
		top: '8px',
		right: '8px',
		height: '26px',
		padding: '0 8px',
		fontSize: '11px',
		background: 'rgba(22, 24, 35, 0.45)',
		backdropFilter: 'blur(10px)',
		borderRadius: '8px',
		color: '#fff',
		display: 'flex',
		alignItems: 'center',
		justifyContent: 'center',
		cursor: 'pointer',
		border: '1px solid rgba(255,255,255,0.2)',
		transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
		fontWeight: 'bold'
	};
	Object.assign(btn.style, style);

	bindButtonClickEvent(btn, vid);
	parent.appendChild(btn);
};

// 通用点击事件
const bindButtonClickEvent = (btn, vid) => {
	btn.onclick = (e) => {
		e.preventDefault();
		e.stopPropagation();

		if (!vid) {
			alert("未能捕获正确的视频 ID");
			return;
		}

		const titleEl = document.querySelector('[data-e2e="detail-video-desc"]') ||
			document.querySelector('.video-info-detail .title') || {
				innerText: "douyin_" + vid
			};
		const title = titleEl.innerText.substring(0, 50).replace(/[\\/:*?"<>|]/g, '_').trim();

		const downloadUrl =
			`http://127.0.0.1:5001/api/download/${vid}?title=${encodeURIComponent(title)}&url=${encodeURIComponent(window.location.href)}`;

		console.log("下载ID：", vid);
		btn.innerHTML = '⏳ 提交 ID: ' + vid.slice(-4);
		window.open(downloadUrl, '_blank');

		setTimeout(() => {
			btn.innerHTML = '↓ 下载视频';
		}, 3000);
	};
};

// 监听页面变化
const observer = new MutationObserver(injectDownloadButton);
observer.observe(document.body, {
	childList: true,
	subtree: true
});

// 初始化执行
injectDownloadButton();