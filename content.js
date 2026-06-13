console.log("Instagram Slideshow Extension loaded.");

let mediaList = [];
let currentIndex = 0;
let slideDuration = 5000; // 5 seconds default
let progressInterval = null;
let currentProgress = 0;
let isPlaying = false;

// UI Elements
let overlay, mediaContainer, startBtn, progressBar, statusIndicator;

function createUI() {
    // Avoid multiple initializations
    if(document.getElementById('ig-slideshow-start-btn')) return;

    // Start button
    startBtn = document.createElement('button');
    startBtn.id = 'ig-slideshow-start-btn';
    startBtn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="5 3 19 12 5 21 5 3"></polygon>
        </svg> Ver Slideshow
    `;
    startBtn.onclick = startSlideshow;
    document.body.appendChild(startBtn);

    // Overlay
    overlay = document.createElement('div');
    overlay.id = 'ig-slideshow-overlay';
    overlay.className = 'hidden';

    mediaContainer = document.createElement('div');
    mediaContainer.id = 'ig-slideshow-media-container';
    
    // Status text (Playing/Paused)
    statusIndicator = document.createElement('div');
    statusIndicator.id = 'ig-slideshow-status';
    
    // Close btn
    const closeBtn = document.createElement('button');
    closeBtn.id = 'ig-slideshow-close';
    closeBtn.innerHTML = '&times;';
    closeBtn.onclick = stopSlideshow;

    // Prev btn
    const prevBtn = document.createElement('button');
    prevBtn.id = 'ig-slideshow-prev';
    prevBtn.className = 'ig-slideshow-nav';
    prevBtn.innerHTML = '&#10094;';
    prevBtn.onclick = (e) => { e.stopPropagation(); prevSlide(); };

    // Next btn
    const nextBtn = document.createElement('button');
    nextBtn.id = 'ig-slideshow-next';
    nextBtn.className = 'ig-slideshow-nav';
    nextBtn.innerHTML = '&#10095;';
    nextBtn.onclick = (e) => { e.stopPropagation(); nextSlide(); };

    // Progress bar
    progressBar = document.createElement('div');
    progressBar.id = 'ig-slideshow-progress-bar';

    // Toggle play/pause on overlay click
    overlay.onclick = (e) => {
        // Prevent toggle if clicking on navigation
        if(e.target.className === 'ig-slideshow-nav' || e.target.id === 'ig-slideshow-close') return;
        togglePlayPause();
    };

    overlay.appendChild(statusIndicator);
    overlay.appendChild(closeBtn);
    overlay.appendChild(prevBtn);
    overlay.appendChild(mediaContainer);
    overlay.appendChild(nextBtn);
    overlay.appendChild(progressBar);
    
    document.body.appendChild(overlay);

    // Keyboard navigation
    document.addEventListener('keydown', (e) => {
        if (!overlay.classList.contains('hidden')) {
            if (e.key === 'ArrowRight') nextSlide();
            if (e.key === 'ArrowLeft') prevSlide();
            if (e.key === 'Escape') stopSlideshow();
            if (e.key === 'f') toggleFullscreen();
            if (e.key === ' ') { e.preventDefault(); togglePlayPause(); }
        }
    });
}

function extractMedia() {
    // Save current media to merge with new ones without losing order
    const oldMedia = [...mediaList];
    mediaList = [];
    
    // Instagram uses generic classes. The safest way is to grab all images and videos.
    // We filter out small UI icons, profile pictures usually are <150px on feed.
    const images = Array.from(document.querySelectorAll('img')).filter(img => img.width > 150 && img.height > 150);
    const videos = Array.from(document.querySelectorAll('video'));

    images.forEach(img => {
        // use src if valid
        const src = img.src || img.getAttribute('srcset')?.split(',')[0].split(' ')[0];
        if (src && !src.includes('data:image')) {
            mediaList.push({ type: 'image', src: src });
        }
    });

    videos.forEach(vid => {
        const src = vid.src || vid.querySelector('source')?.src;
        if (src) {
            mediaList.push({ type: 'video', src: src });
        }
    });

    // Remove duplicates based on URL
    mediaList = mediaList.filter((value, index, self) =>
        index === self.findIndex((t) => (
            t.src === value.src
        ))
    );
    
    // Merge new ones ensuring we don't lose the index context if possible
    // For simplicity, if we run this often, we just replace the array. 
    console.log(`Extracted ${mediaList.length} media items.`);
}

function startSlideshow() {
    extractMedia();
    if (mediaList.length === 0) {
        alert("No se encontraron fotos o videos. Desplázate hacia abajo para cargar contenido.");
        return;
    }
    
    currentIndex = 0;
    overlay.classList.remove('hidden');
    
    // slight delay for CSS transition
    setTimeout(() => overlay.classList.add('visible'), 10);
    
    // Request fullscreen
    toggleFullscreen(true);

    startPlayback();
}

function stopSlideshow() {
    overlay.classList.remove('visible');
    setTimeout(() => overlay.classList.add('hidden'), 300);
    stopPlayback();
    mediaContainer.innerHTML = '';
    
    toggleFullscreen(false);
}

function showCurrentMedia() {
    if (mediaList.length === 0) return;
    const media = mediaList[currentIndex];
    mediaContainer.innerHTML = '';
    
    if (media.type === 'image') {
        const img = document.createElement('img');
        img.src = media.src;
        mediaContainer.appendChild(img);
    } else if (media.type === 'video') {
        const vid = document.createElement('video');
        vid.src = media.src;
        vid.autoplay = true;
        vid.loop = true;
        vid.muted = false; 
        vid.controls = true; 
        // Stop the slideshow timer when video is playing? 
        // Videos can be longer than 5 seconds. Let's pause timer for videos.
        vid.onplay = () => {
             // We can pause the normal timer and just let the video loop or end
             // For simplicity, let's keep the timer but maybe extend it to video length
             if(vid.duration && !isNaN(vid.duration)) {
                slideDuration = vid.duration * 1000;
             } else {
                slideDuration = 10000; // 10s default for unknown video length
             }
             resetTimer();
        };
        vid.onloadedmetadata = () => {
            if(vid.duration && !isNaN(vid.duration)) {
                slideDuration = vid.duration * 1000;
                resetTimer();
            }
        };
        mediaContainer.appendChild(vid);
    }
    
    // default for images
    if(media.type === 'image') {
        slideDuration = 5000; // 5 seconds for images
        resetTimer();
    }
}

function nextSlide() {
    extractMedia(); // Try to get more media if the user has scrolled before starting
    currentIndex = (currentIndex + 1) % mediaList.length;
    showCurrentMedia();
}

function prevSlide() {
    currentIndex = (currentIndex - 1 + mediaList.length) % mediaList.length;
    showCurrentMedia();
}

function startPlayback() {
    isPlaying = true;
    statusIndicator.innerText = '';
    showCurrentMedia();
}

function stopPlayback() {
    isPlaying = false;
    statusIndicator.innerText = 'Pausado';
    clearInterval(progressInterval);
    progressBar.style.width = '0%';
    
    // Pause video if any
    const vid = mediaContainer.querySelector('video');
    if(vid) vid.pause();
}

function togglePlayPause() {
    if (isPlaying) {
        stopPlayback();
    } else {
        startPlayback();
    }
}

function toggleFullscreen(force) {
    if (force === true) {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen().catch(() => {});
        }
    } else if (force === false) {
        if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
        }
    } else {
        if (!document.fullscreenElement) {
            if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(() => {});
            }
        } else {
            if (document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
        }
    }
}

function startTimer() {
    clearInterval(progressInterval);
    
    currentProgress = 0;
    const intervalTick = 50; 
    const totalTicks = slideDuration / intervalTick;
    
    progressInterval = setInterval(() => {
        currentProgress++;
        progressBar.style.width = `${(currentProgress / totalTicks) * 100}%`;
        if (currentProgress >= totalTicks) {
            nextSlide();
        }
    }, intervalTick);
}

function resetTimer() {
    if (isPlaying) {
        startTimer();
    }
}

// Ensure the UI is injected
const observer = new MutationObserver(() => {
    if (document.body && !document.getElementById('ig-slideshow-start-btn')) {
        createUI();
    }
});
observer.observe(document.documentElement, { childList: true, subtree: true });

// Initial check
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createUI);
} else {
    createUI();
}
