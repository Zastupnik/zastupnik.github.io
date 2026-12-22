// phones get smaller copies of the same clips
const small = matchMedia('(max-width: 760px), (max-height: 500px)').matches;

export const clipUrl = name => `media/${small ? 'small/' : ''}${name}.mp4`;

if (small) {
  document.querySelectorAll('video').forEach(video => {
    video.src = video.getAttribute('src').replace('media/', 'media/small/');
  });
}
