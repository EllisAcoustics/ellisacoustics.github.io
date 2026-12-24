PORT ?= 8765

.PHONY: serve build cv card check help
help:           ## List commands
	@grep -E '^[a-z]+:.*##' $(MAKEFILE_LIST) | sed 's/:.*##/\t/'
serve:          ## Preview the site on http://localhost:$(PORT)
	python3 -m http.server $(PORT)
build:          ## Inline CSS/JS and subset fonts into every page
	python3 tools/build.py
cv:             ## Typeset cv/Max-Ellis-CV.pdf from tools/cv.html and check it against the site
	python3 tools/make_cv.py
card:           ## Regenerate the link-preview card from tools/og-card.html (site must be served)
	python3 tools/make_card.py
check:          ## Run HTML lint, smoke test, contrast audit, text-style check and phone-strip check (site must be served)
	python3 tools/qa/html_lint.py && python3 tools/qa/smoke.py && python3 tools/qa/contrast.py && python3 tools/qa/type.py && python3 tools/qa/strips.py
