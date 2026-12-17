# Study Notes Local | Windows trial

This optional desktop prototype tests ChatGPT plan access for a PDF. It is separate from the hosted site. It never writes to Supabase or uses an API key.

1. Install Python 3.12 or 3.13 for Windows with Tk and the Python launcher. Extract the branch ZIP, open local-study, then run Start.cmd. It creates a virtual environment and installs the pinned packages from PyPI.
2. Choose a trusted PDF and start with one page. Allow the browser to return to the local callback after signing in with ChatGPT. Only grant plan access if you want to use your allowance or available credits.
3. Select an image-capable model. Generate sends the selected first pages as images to OpenAI after confirmation. The window can pause while streaming. Review the output and save Markdown locally. No automatic import, background job or payment fallback.
4. Close the app to discard in-memory tokens. The .study-notes-local folder in your home directory holds the host ID, issued client ID and verified subject only. To disconnect, revoke the app in ChatGPT settings. One profile per OS user.

If a sign-in or inference step fails, report the displayed error type or HTTP status only. Never share tokens or callback URLs. This prototype requires online sign-in, account eligibility and image input support. It has only been tested offline with simulated authorization and response events. Run python -m unittest -v in this directory after installing requirements.
