// Keep the project index usable even when scripting is disabled.
const projects = [...document.querySelectorAll('#work details')];
const button = document.querySelector('#expand');
const allOpen = () => projects.every(project => project.open);

function updateLabel() {
  button.textContent = allOpen() ? 'Collapse all −' : 'Expand all +';
}

function revealProject() {
  const project = document.getElementById(location.hash.slice(1))?.closest('#work details');
  if (!project) return;
  project.open = true;
  project.scrollIntoView();
}

button.hidden = false;
button.addEventListener('click', () => {
  const open = !allOpen();
  projects.forEach(project => { project.open = open; });
});
projects.forEach(project => project.addEventListener('toggle', () => {
  if (!project.open) project.querySelectorAll('video').forEach(video => video.pause());
  updateLabel();
}));
window.addEventListener('hashchange', revealProject);
window.addEventListener('pageshow', revealProject);
revealProject();
updateLabel();
