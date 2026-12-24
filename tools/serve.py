"""npm run dev. 글꼴 조각을 한꺼번에 받을 때 연결이 끊기지 않도록 대기열을 늘린 시험용 서버. python3 tools/serve.py [포트]"""
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
class Server(ThreadingHTTPServer): request_queue_size = 256
Server(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 5180), SimpleHTTPRequestHandler).serve_forever()
