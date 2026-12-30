// The research used to be on this page: links to a part of it carry on to its own
if (/^#(method|ethos|outcome|publications|references|ref-\d+)$/.test(location.hash)) {
  location.replace(`research${location.hash}`);
}
