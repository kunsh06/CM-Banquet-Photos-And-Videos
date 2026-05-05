/*
  CM Banquet Photo Gallery
  Front-end JavaScript

  ADD OR REMOVE PHOTOS / VIDEOS:
  Put files inside the uploads folder.
  Delete files from the uploads folder to remove them from the gallery.
*/

const views = {
  home: document.getElementById("homeView"),
  gallery: document.getElementById("galleryView")
};

const galleryGrid = document.getElementById("galleryGrid");
const galleryMessage = document.getElementById("galleryMessage");
const mediaModal = document.getElementById("mediaModal");
const modalContent = document.getElementById("modalContent");
const modalClose = document.getElementById("modalClose");

function showView(viewName) {
  Object.values(views).forEach((view) => view.classList.remove("active"));
  views[viewName].classList.add("active");
}

async function loadGallery() {
  galleryGrid.innerHTML = "";
  galleryMessage.textContent = "Loading media...";

  try {
    const response = await fetch("/api/media");
    const data = await response.json();

    if (!data.media.length) {
      galleryMessage.textContent = "No photos or videos are in the uploads folder yet.";
      return;
    }

    galleryMessage.textContent = "";

    data.media.forEach((item) => {
      const card = document.createElement("article");
      card.className = "media-card";

      const previewButton = document.createElement("button");
      previewButton.className = "media-button";
      previewButton.type = "button";

      const preview = createMediaElement(item, false);

      const downloadLink = document.createElement("a");
      downloadLink.className = "download-link";
      downloadLink.href = item.url;
      downloadLink.download = item.name;
      downloadLink.textContent = "Download";

      previewButton.appendChild(preview);
      card.appendChild(previewButton);
      card.appendChild(downloadLink);
      galleryGrid.appendChild(card);

      previewButton.addEventListener("click", () => openModal(item));
    });
  } catch (error) {
    galleryMessage.textContent = "Could not load the gallery. Make sure the server is running.";
  }
}

function createMediaElement(item, fullSize) {
  if (item.type === "video") {
    const video = document.createElement("video");
    video.src = item.url;
    video.controls = fullSize;
    video.muted = !fullSize;
    video.loop = false;
    video.playsInline = true;
    video.preload = "metadata";
    video.setAttribute("aria-label", item.name);
    return video;
  }

  const image = document.createElement("img");
  image.src = item.url;
  image.alt = item.name;
  image.loading = fullSize ? "eager" : "lazy";

  image.addEventListener("error", () => {
    image.replaceWith(createFallback(item));
  });

  return image;
}

function createFallback(item) {
  const fallback = document.createElement("div");
  fallback.className = "media-fallback";
  fallback.textContent = item.name;
  return fallback;
}

function openModal(item) {
  modalContent.innerHTML = "";
  modalContent.appendChild(createMediaElement(item, true));
  mediaModal.classList.add("open");
  mediaModal.setAttribute("aria-hidden", "false");
}

function closeModal() {
  mediaModal.classList.remove("open");
  mediaModal.setAttribute("aria-hidden", "true");
  modalContent.innerHTML = "";
}

function routePage() {
  const page = window.location.hash.replace("#", "") || "home";

  if (page === "gallery") {
    showView("gallery");
    loadGallery();
    return;
  }

  showView("home");
}

modalClose.addEventListener("click", closeModal);

mediaModal.addEventListener("click", (event) => {
  if (event.target === mediaModal) {
    closeModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModal();
  }
});

window.addEventListener("hashchange", routePage);
routePage();
