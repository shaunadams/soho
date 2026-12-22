const galleryLinks = [...document.querySelectorAll('.treatment-gallery a')];

document.body.insertAdjacentHTML('beforeend', `
  <dialog class="gallery-lightbox" aria-label="Treatment photo gallery">
    <div class="gallery-toolbar">
      <button type="button" class="gallery-play">Play slideshow</button>
      <button type="button" class="gallery-close" aria-label="Close gallery" autofocus>×</button>
    </div>
    <img class="gallery-image" width="1200" height="1500" alt="">
    <div class="gallery-navigation">
      <button type="button" class="gallery-previous" aria-label="Previous photo">←</button>
      <div class="gallery-caption" aria-live="polite">
        <span class="gallery-description"></span>
        <span class="gallery-position"></span>
      </div>
      <button type="button" class="gallery-next" aria-label="Next photo">→</button>
    </div>
  </dialog>
`);

const lightbox = document.querySelector('.gallery-lightbox');
const photo = lightbox.querySelector('.gallery-image');
const description = lightbox.querySelector('.gallery-description');
const positionLabel = lightbox.querySelector('.gallery-position');
const caption = lightbox.querySelector('.gallery-caption');
const playButton = lightbox.querySelector('.gallery-play');
let currentPhoto = 0;
let slideshowTimer = null;
let openLink;

function showPhoto(index) {
  currentPhoto = (index + galleryLinks.length) % galleryLinks.length;
  const link = galleryLinks[currentPhoto];
  const text = link.querySelector('img').alt;
  photo.src = link.href;
  photo.alt = text;
  description.textContent = text;
  positionLabel.textContent = `${currentPhoto + 1} / ${galleryLinks.length}`;
}

function stopSlideshow() {
  clearInterval(slideshowTimer);
  slideshowTimer = null;
  playButton.textContent = 'Play slideshow';
  caption.setAttribute('aria-live', 'polite');
}

function movePhoto(step) {
  stopSlideshow();
  showPhoto(currentPhoto + step);
}

galleryLinks.forEach((link, index) => {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openLink = link;
    showPhoto(index);
    lightbox.showModal();
  });
});

playButton.addEventListener('click', () => {
  if (slideshowTimer !== null) {
    stopSlideshow();
    return;
  }
  playButton.textContent = 'Pause slideshow';
  caption.setAttribute('aria-live', 'off');
  slideshowTimer = setInterval(() => showPhoto(currentPhoto + 1), 3500);
});

lightbox.querySelector('.gallery-previous').addEventListener('click', () => movePhoto(-1));
lightbox.querySelector('.gallery-next').addEventListener('click', () => movePhoto(1));
lightbox.querySelector('.gallery-close').addEventListener('click', () => lightbox.close());
lightbox.addEventListener('click', event => {
  if (event.target === lightbox) lightbox.close();
});
lightbox.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    movePhoto(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
lightbox.addEventListener('close', () => {
  stopSlideshow();
  openLink.focus({ preventScroll: true });
});
