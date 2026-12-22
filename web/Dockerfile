FROM nginx:stable-alpine
COPY web/nginx.conf /etc/nginx/nginx.conf
COPY dist/ /usr/share/nginx/html/
RUN chmod -R a+rX /usr/share/nginx/html && chmod a+r /etc/nginx/nginx.conf
USER nginx
ENTRYPOINT ["nginx", "-g", "daemon off;"]
