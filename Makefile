PORT ?= 8765

.PHONY: help serve build format cv preview check

help:           ## List the commands
	@grep -E '^[a-z]+:.*##' $(MAKEFILE_LIST) | sed 's/:.*##/\t/'
serve:          ## Preview the site on http://localhost:$(PORT)
	python3 -m http.server $(PORT)
build:          ## Build the pages from src/
	python3 tools/build.py
format:         ## One code style for the CSS, JavaScript and Python
	npx --yes prettier@3.10.3 --write "src/**/*.{css,js}" "tools/qa/*.js"
	black --quiet --skip-string-normalization --line-length 120 tools design
cv:             ## Typeset cv/Max-Ellis-CV.pdf from tools/cv.html and compare it with the site
	python3 tools/make_cv.py
preview:        ## Draw the link preview from tools/link-preview.html
	python3 tools/make_link_preview.py
check:          ## HTML, browser smoke test, contrast, text styles and phone strips (the site has to be served)
	python3 tools/qa/html_lint.py
	python3 tools/qa/smoke.py
	python3 tools/qa/contrast.py
	python3 tools/qa/type.py
	python3 tools/qa/strips.py
