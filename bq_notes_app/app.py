import re
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def clean_text(html_content):
    """Utility to get clean plain text from HTML content for tweets or summaries."""
    soup = BeautifulSoup(html_content, "html.parser")
    # Replace link tags with text [text](url) or just text
    for a in soup.find_all("a"):
        a.replace_with(a.get_text())
    text = soup.get_text()
    # Normalize whitespaces
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def parse_xml_feed(xml_data):
    # Namespace dictionary for Atom feed
    namespaces = {'atom': 'http://www.w3.org/2005/Atom'}
    
    root = ET.fromstring(xml_data)
    
    releases = []
    
    for entry in root.findall('atom:entry', namespaces):
        date_str = entry.find('atom:title', namespaces).text.strip()
        entry_id = entry.find('atom:id', namespaces).text.strip()
        updated_str = entry.find('atom:updated', namespaces).text.strip()
        
        # Link
        link_elem = entry.find("atom:link[@rel='alternate']", namespaces)
        if link_elem is None:
            link_elem = entry.find("atom:link", namespaces)
        alternate_link = link_elem.attrib.get('href', '') if link_elem is not None else ''
        
        # Content
        content_elem = entry.find('atom:content', namespaces)
        content_html = content_elem.text if content_elem is not None else ''
        
        # Parse content_html into individual release items
        items = []
        if content_html:
            soup = BeautifulSoup(content_html, 'html.parser')
            
            current_type = "Update"
            current_html_parts = []
            
            for child in soup.contents:
                # NavigableString vs Tag
                if child.name == 'h3':
                    if current_html_parts:
                        html_str = "".join(str(c) for c in current_html_parts).strip()
                        if html_str:
                            items.append({
                                'type': current_type,
                                'content': html_str,
                                'text': clean_text(html_str)
                            })
                    current_type = child.get_text().strip()
                    current_html_parts = []
                else:
                    current_html_parts.append(child)
            
            # Append last item
            if current_html_parts:
                html_str = "".join(str(c) for c in current_html_parts).strip()
                if html_str:
                    items.append({
                        'type': current_type,
                        'content': html_str,
                        'text': clean_text(html_str)
                    })
        
        # If no items were parsed but there is HTML content, wrap the whole thing
        if not items and content_html:
            items.append({
                'type': 'Update',
                'content': content_html,
                'text': clean_text(content_html)
            })
            
        releases.append({
            'id': entry_id,
            'date': date_str,
            'updated': updated_str,
            'link': alternate_link,
            'items': items
        })
        
    return releases

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    try:
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
        )
        with urllib.request.urlopen(req) as response:
            xml_data = response.read()
            
        releases = parse_xml_feed(xml_data)
        return jsonify({
            'success': True,
            'releases': releases
        })
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
