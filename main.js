document.addEventListener('DOMContentLoaded', () => {
    // --- 元素获取 ---
    const imageUrlInput = document.getElementById('image-url');
    const imageUploadInput = document.getElementById('image-upload');
    const productLinkInput = document.getElementById('product-link');
    const productPriceInput = document.getElementById('product-price');
    const addTopBtn = document.getElementById('add-top-btn');
    const addPantsBtn = document.getElementById('add-pants-btn');
    const saveOutfitBtn = document.getElementById('save-outfit-btn');
    const clearCanvasBtn = document.getElementById('clear-canvas-btn');
    const generateShareLinkBtn = document.getElementById('generate-share-link-btn');

    const topContainer = document.getElementById('top-container');
    const pantsContainer = document.getElementById('pants-container');

    const topDetails = document.getElementById('top-details');
    const pantsDetails = document.getElementById('pants-details');
    const totalPriceEl = document.getElementById('total-price');

    const savedOutfitsList = document.getElementById('saved-outfits-list');
    const savedOutfitsTitle = document.getElementById('saved-outfits-title');

    const shareModal = document.getElementById('share-modal');
    const shareLinkTextarea = document.getElementById('share-link-textarea');
    const qrcodeContainer = document.getElementById('qrcode-container');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const copyLinkBtn = document.getElementById('copy-link-btn');

    // --- 数据状态 ---
    let currentOutfit = { top: null, pants: null };
    let savedOutfits = [];

    // --- 初始化 ---
    // 从 localStorage 读取上次保存的搭配
    const storedOutfits = localStorage.getItem('wennyFashionOutfits_Pro');
    if (storedOutfits) {
        savedOutfits = JSON.parse(storedOutfits);
        renderSavedOutfits();
    }
    initializeEditorEventListeners();
    initializeInteractJs();

    // --- 编辑模式下的事件监听器 ---
    function initializeEditorEventListeners() {
        addTopBtn.addEventListener('click', () => addClothingItem('top'));
        addPantsBtn.addEventListener('click', () => addClothingItem('pants'));

        clearCanvasBtn.addEventListener('click', () => {
            currentOutfit = { top: null, pants: null };
            updateCanvasAndDetails();
        });

        saveOutfitBtn.addEventListener('click', () => {
            if (!currentOutfit.top && !currentOutfit.pants) {
                alert('当前画布是空的，无法保存！');
                return;
            }
            const newOutfit = { ...currentOutfit, savedAt: new Date().toISOString() };
            savedOutfits.unshift(newOutfit);
            persistSavedOutfits();
            renderSavedOutfits();
            alert('搭配已保存！');
        });

        // **核心变化**：分享按钮现在与后端交互
        generateShareLinkBtn.addEventListener('click', () => {
            if (savedOutfits.length === 0) {
                alert('请先保存至少一套搭配再分享！');
                return;
            }
            // 显示“正在生成”的提示
            generateShareLinkBtn.textContent = '正在生成...';
            generateShareLinkBtn.disabled = true;

            fetch('/api/share', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ outfits: savedOutfits })
            })
            .then(response => response.json())
            .then(data => {
                if (data.shareUrl) {
                    const fullShareUrl = window.location.origin + data.shareUrl;
                    shareLinkTextarea.value = fullShareUrl;

                    // 生成二维码
                    qrcodeContainer.innerHTML = '';
                    const qr = qrcode(0, 'M');
                    qr.addData(fullShareUrl);
                    qr.make();
                    qrcodeContainer.innerHTML = qr.createImgTag(4);

                    shareModal.style.display = 'flex';
                } else {
                    alert('生成分享链接失败：' + data.error);
                }
            })
            .catch(error => {
                console.error('分享失败:', error);
                alert('生成分享链接时发生网络错误，请确保后端服务正在运行。');
            })
            .finally(() => {
                // 恢复按钮状态
                generateShareLinkBtn.textContent = '分享我的所有搭配';
                generateShareLinkBtn.disabled = false;
            });
        });

        closeModalBtn.addEventListener('click', () => {
            shareModal.style.display = 'none';
        });

        copyLinkBtn.addEventListener('click', () => {
            shareLinkTextarea.select();
            shareLinkTextarea.setSelectionRange(0, 99999);
            navigator.clipboard.writeText(shareLinkTextarea.value).then(() => {
                copyLinkBtn.textContent = '已复制！';
                setTimeout(() => { copyLinkBtn.textContent = '一键复制'; }, 2000);
            }).catch(err => {
                console.error('复制失败:', err);
                alert('复制失败，您的浏览器可能不支持此功能，请手动复制。');
            });
        });

        savedOutfitsList.addEventListener('click', (event) => {
            const target = event.target;
            const outfitIndex = target.closest('li')?.dataset.index;
            if (outfitIndex === undefined) return;
            if (target.classList.contains('load-btn')) loadOutfit(outfitIndex);
            else if (target.classList.contains('delete-btn')) deleteOutfit(outfitIndex);
        });
    }

    // --- 核心功能函数 ---
    async function addClothingItem(type) {
        let imageUrl = imageUrlInput.value.trim();

        // **核心变化**：处理图片上传
        if (imageUploadInput.files.length > 0) {
            const formData = new FormData();
            formData.append('image', imageUploadInput.files[0]);

            try {
                const response = await fetch('/api/upload', { method: 'POST', body: formData });
                const result = await response.json();
                if (result.imageUrl) {
                    imageUrl = result.imageUrl; // 使用后端返回的图片URL
                } else {
                    alert('图片上传失败：' + result.error);
                    return;
                }
            } catch (error) {
                alert('图片上传时发生网络错误。');
                return;
            }
        }

        if (!isValidHttpUrl(imageUrl, true)) {
            alert('请输入有效的图片地址或上传一张图片！');
            return;
        }

        const price = parseFloat(productPriceInput.value) || 0;
        const initialStyle = (type === 'top')
            ? { top: '100px', left: '125px', width: '250px', height: 'auto', transform: 'translate(0px, 0px)' }
            : { top: '300px', left: '125px', width: '250px', height: 'auto', transform: 'translate(0px, 0px)' };

        currentOutfit[type] = {
            imageUrl,
            productLink: productLinkInput.value.trim(),
            price: price,
            style: initialStyle
        };
        updateCanvasAndDetails();
        clearInputs();
    }

    function renderSavedOutfits() {
        savedOutfitsList.innerHTML = '';
        if (savedOutfits.length === 0) {
            savedOutfitsList.innerHTML = '<li>暂无已保存的搭配</li>';
            return;
        }
        savedOutfits.forEach((outfit, index) => {
            let topDetailHtml = '';
            if (outfit.top) {
                const linkHTML = outfit.top.productLink && isValidHttpUrl(outfit.top.productLink, false) ? `<a href="${outfit.top.productLink}" target="_blank">商品链接</a>` : `<span>无链接</span>`;
                topDetailHtml = `<div class="item-detail-saved"><strong>上衣:</strong> ${linkHTML} - ¥${outfit.top.price.toFixed(2)}</div>`;
            }
            let pantsDetailHtml = '';
            if (outfit.pants) {
                const linkHTML = outfit.pants.productLink && isValidHttpUrl(outfit.pants.productLink, false) ? `<a href="${outfit.pants.productLink}" target="_blank">商品链接</a>` : `<span>无链接</span>`;
                pantsDetailHtml = `<div class="item-detail-saved"><strong>裤子:</strong> ${linkHTML} - ¥${outfit.pants.price.toFixed(2)}</div>`;
            }
            const total = (outfit.top?.price || 0) + (outfit.pants?.price || 0);
            const li = document.createElement('li');
            li.dataset.index = index;
            li.innerHTML = `
                <div class="outfit-summary">
                    <span class="outfit-info">搭配 ${index + 1}</span>
                    <span class="outfit-price">¥${total.toFixed(2)}</span>
                </div>
                <div class="outfit-breakdown">${topDetailHtml || ''}${pantsDetailHtml || ''}</div>
                <div class="outfit-actions"><button class="load-btn">加载</button><button class="delete-btn">删除</button></div>
            `;
            savedOutfitsList.appendChild(li);
        });
    }

    function updateCanvasAndDetails() {
        topContainer.innerHTML = ''; pantsContainer.innerHTML = '';
        applyStyle(topContainer, { zIndex: 20 }); applyStyle(pantsContainer, { zIndex: 10 });
        if (currentOutfit.top) { topContainer.innerHTML = `<img src="${currentOutfit.top.imageUrl}" alt="上衣">`; applyStyle(topContainer, currentOutfit.top.style); }
        if (currentOutfit.pants) { pantsContainer.innerHTML = `<img src="${currentOutfit.pants.imageUrl}" alt="裤子">`; applyStyle(pantsContainer, currentOutfit.pants.style); }
        updateDetails(topDetails, '上衣', currentOutfit.top);
        updateDetails(pantsDetails, '裤子', currentOutfit.pants);
        const total = (currentOutfit.top?.price || 0) + (currentOutfit.pants?.price || 0);
        totalPriceEl.textContent = `¥ ${total.toFixed(2)}`;
    }
    function loadOutfit(index) { currentOutfit = JSON.parse(JSON.stringify(savedOutfits[index])); updateCanvasAndDetails(); alert('搭配已加载到画布！'); }
    function deleteOutfit(index) { if (confirm('确定要删除这个搭配吗？')) { savedOutfits.splice(index, 1); persistSavedOutfits(); renderSavedOutfits(); } }
    function persistSavedOutfits() { localStorage.setItem('wennyFashionOutfits_Pro', JSON.stringify(savedOutfits)); }
    function updateDetails(element, label, itemData) { if (itemData) { const linkHTML = itemData.productLink && isValidHttpUrl(itemData.productLink, false) ? `<a href="${itemData.productLink}" target="_blank">商品链接</a>` : `<span>无链接</span>`; element.innerHTML = `<strong>${label}:</strong> ${linkHTML} <span>- ¥${itemData.price.toFixed(2)}</span>`; } else { element.innerHTML = `<strong>${label}:</strong> <span>暂无</span>`; } }
    function clearInputs() { imageUrlInput.value = ''; productLinkInput.value = ''; productPriceInput.value = ''; imageUploadInput.value = ''; }
    function applyStyle(element, styleObject) { if (!styleObject) return; for (const prop in styleObject) { element.style[prop] = styleObject[prop]; } }

    function isValidHttpUrl(string, allowLocal = false) {
        if (!string) return false;
        if (allowLocal && string.startsWith('/')) return true; // 允许本地路径，如 /uploads/...
        try { const url = new URL(string); return url.protocol === "http:" || url.protocol === "https:"; } catch (_) { return false; }
    }

    function initializeInteractJs() {
        interact('.item').draggable({
            listeners: { move(event) {
                const target = event.target, type = target.id.includes('top') ? 'top' : 'pants';
                if (!currentOutfit[type]) return;
                const style = currentOutfit[type].style, transformMatch = style.transform.match(/translate\(([-.0-9]+)px, ([-.0-9]+)px\)/);
                const x = (transformMatch ? parseFloat(transformMatch[1]) : 0) + event.dx, y = (transformMatch ? parseFloat(transformMatch[2]) : 0) + event.dy;
                style.transform = `translate(${x}px, ${y}px)`; target.style.transform = style.transform;
            }}
        }).resizable({
            edges: { left: true, right: true, bottom: true, top: true },
            listeners: { move(event) {
                const target = event.target, type = target.id.includes('top') ? 'top' : 'pants';
                if (!currentOutfit[type]) return;
                const style = currentOutfit[type].style;
                style.width = `${event.rect.width}px`; style.height = `${event.rect.height}px`;
                target.style.width = style.width; target.style.height = style.height;
            }}
        });
    }
});